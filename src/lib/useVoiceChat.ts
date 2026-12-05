import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceParticipant } from '@shared/types';
import type { RoomTransport, VoiceSignalPayload } from './roomTransport';

interface UseVoiceChatOptions {
  transport: RoomTransport;
  roomId: string;
  myPlayerId: string;
  myPlayerName: string;
  enabled: boolean;
  participants: VoiceParticipant[];
  forceMute?: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useVoiceChat({
  transport,
  roomId,
  myPlayerId,
  myPlayerName,
  enabled,
  participants,
  forceMute = false,
}: UseVoiceChatOptions) {
  const [inVoice, setInVoice] = useState(false);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [speakingIds, setSpeakingIds] = useState<Record<string, boolean>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyzersRef = useRef<Map<string, AnalyserNode>>(new Map());
  const deafenedRef = useRef(deafened);
  deafenedRef.current = deafened;

  const attachAnalyzer = useCallback((peerId: string, stream: MediaStream) => {
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctor();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyzersRef.current.set(peerId, analyser);
    } catch {
      // Ignore analyzer errors in headless environments
    }
  }, []);

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    const audio = remoteAudioRef.current.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      remoteAudioRef.current.delete(peerId);
    }
    analyzersRef.current.delete(peerId);
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string) => {
      cleanupPeer(peerId);
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          transport.sendVoiceSignal(roomId, myPlayerId, peerId, {
            type: 'candidate',
            candidate: e.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream) return;
        let audio = remoteAudioRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.muted = deafenedRef.current;
          remoteAudioRef.current.set(peerId, audio);
        }
        audio.srcObject = stream;
        audio.play().catch(() => {});
        attachAnalyzer(peerId, stream);
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [attachAnalyzer, cleanupPeer, myPlayerId, roomId, transport]
  );

  const leaveVoice = useCallback(() => {
    setInVoice(false);
    setMicError(null);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    for (const peerId of Array.from(peersRef.current.keys())) {
      cleanupPeer(peerId);
    }
    analyzersRef.current.delete(myPlayerId);
    transport.leaveVoice(roomId, myPlayerId);
  }, [cleanupPeer, myPlayerId, roomId, transport]);

  const joinVoice = useCallback(async () => {
    if (!enabled) return;
    setMicError(null);
    let hasMic = false;

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !(muted || forceMute);
        });
        attachAnalyzer(myPlayerId, stream);
        hasMic = true;
      } else {
        setMicError('Trình duyệt không hỗ trợ micro; bạn vẫn có thể nghe kênh đàm thoại.');
      }
    } catch {
      setMicError('Không truy cập được micro (thiếu quyền hoặc thiết bị); đang vào chế độ chỉ nghe.');
    }

    const startMuted = !hasMic || muted || forceMute;
    setMuted(startMuted);
    setInVoice(true);

    await transport.joinVoice(roomId, myPlayerId, myPlayerName, startMuted, deafened);
  }, [attachAnalyzer, deafened, enabled, forceMute, muted, myPlayerId, myPlayerName, roomId, transport]);

  // Sync mute state on tracks + forceMute
  useEffect(() => {
    const effectiveMuted = muted || forceMute;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !effectiveMuted;
      });
    }
    if (inVoice) {
      transport.updateVoiceState(roomId, myPlayerId, effectiveMuted, deafened);
    }
  }, [deafened, forceMute, inVoice, muted, myPlayerId, roomId, transport]);

  // Sync deafened on remote audio tags
  useEffect(() => {
    for (const audio of remoteAudioRef.current.values()) {
      audio.muted = deafened;
    }
  }, [deafened]);

  // Signaling listeners
  useEffect(() => {
    if (!inVoice) return;

    const unsubJoin = transport.onVoicePeerJoined(async ({ playerId }) => {
      if (playerId === myPlayerId) return;
      const pc = createPeerConnection(playerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      transport.sendVoiceSignal(roomId, myPlayerId, playerId, {
        type: 'offer',
        sdp: offer,
      });
    });

    const unsubLeft = transport.onVoicePeerLeft(({ playerId }) => {
      cleanupPeer(playerId);
    });

    const unsubSig = transport.onVoiceSignal(
      async ({
        fromPlayerId,
        signal,
      }: {
        fromPlayerId: string;
        signal: VoiceSignalPayload;
      }) => {
        if (fromPlayerId === myPlayerId) return;
        let pc = peersRef.current.get(fromPlayerId);
        if (signal.type === 'offer' && signal.sdp) {
          pc = createPeerConnection(fromPlayerId);
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          transport.sendVoiceSignal(roomId, myPlayerId, fromPlayerId, {
            type: 'answer',
            sdp: answer,
          });
        } else if (signal.type === 'answer' && signal.sdp && pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        } else if (signal.type === 'candidate' && signal.candidate && pc) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } catch {
            // Ignore stale ICE
          }
        }
      }
    );

    return () => {
      unsubJoin();
      unsubLeft();
      unsubSig();
    };
  }, [cleanupPeer, createPeerConnection, inVoice, myPlayerId, roomId, transport]);

  // Voice activity detection polling
  useEffect(() => {
    if (!inVoice) {
      setSpeakingIds({});
      return;
    }
    const buf = new Uint8Array(128);
    const id = setInterval(() => {
      const next: Record<string, boolean> = {};
      for (const [pid, analyser] of analyzersRef.current.entries()) {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        next[pid] = avg > 18;
      }
      setSpeakingIds(next);
    }, 180);
    return () => clearInterval(id);
  }, [inVoice]);

  // Cleanup when leaving room or unmounting
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      for (const pid of Array.from(peersRef.current.keys())) {
        cleanupPeer(pid);
      }
    };
  }, [cleanupPeer, roomId]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) {
      setMicError('Không tìm thấy micro đang hoạt động — đang ở chế độ chỉ nghe.');
      return;
    }
    setMuted((m) => !m);
  }, []);

  const toggleDeafen = useCallback(() => {
    setDeafened((d) => !d);
  }, []);

  return {
    inVoice,
    muted: muted || forceMute,
    deafened,
    micError,
    speakingIds,
    participants,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleDeafen,
  };
}
