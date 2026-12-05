import { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  HeadphoneOff,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  AlertTriangle,
  Radio,
} from 'lucide-react';
import type { ChatChannel, ChatMessage, PublicRoomState } from '@shared/types';
import type { WerewolfViewState } from '@shared/games/werewolf';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

interface VoiceControlState {
  inVoice: boolean;
  muted: boolean;
  deafened: boolean;
  micError: string | null;
  speakingIds: Record<string, boolean>;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  toggleDeafen: () => void;
}

interface CommunicationDockProps {
  room: PublicRoomState;
  myPlayerId: string;
  onSendChat: (text: string, channel: ChatChannel) => Promise<string | null>;
  voice: VoiceControlState;
}

export function CommunicationDock({
  room,
  myPlayerId,
  onSendChat,
  voice,
}: CommunicationDockProps) {
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [channel, setChannel] = useState<ChatChannel>('ALL');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const wf = room.gameType === 'werewolf' && room.gameState
    ? (room.gameState as WerewolfViewState)
    : null;
  const wfMe = wf?.players.find((p) => p.playerId === myPlayerId);
  const myRole = wf?.myInfo?.myRole;
  const isWolfNight = Boolean(
    wf && wf.phase === 'NIGHT_WOLVES' && myRole === 'WEREWOLF' && wfMe?.alive
  );
  const isDeadInWerewolf = Boolean(wf && wfMe && !wfMe.alive && wf.phase !== 'GAME_OVER');

  useEffect(() => {
    if (isDeadInWerewolf) setChannel('GHOST');
    else if (isWolfNight) setChannel('WOLF');
    else setChannel('ALL');
  }, [isDeadInWerewolf, isWolfNight]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [room.chat.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setChatError(null);
    const err = await onSendChat(draft, channel);
    if (err) setChatError(err);
    else setDraft('');
  };

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-[#E5E5E5] bg-white shadow-sm overflow-hidden">
      <Tabs defaultValue="chat" className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3">
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="chat">
              <MessageSquare className="h-3.5 w-3.5" />
              Chat ({room.chat.length})
            </TabsTrigger>
            <TabsTrigger value="voice">
              <PhoneCall className="h-3.5 w-3.5" />
              Thoại ({room.voiceParticipants.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* CHAT TAB */}
        <TabsContent value="chat" className="flex flex-1 flex-col min-h-[340px] max-h-[540px] lg:max-h-none">
          {room.gameType === 'werewolf' && wf && wf.phase !== 'GAME_OVER' && (
            <div className="flex items-center justify-between border-b border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2 text-xs font-semibold">
              <span className="text-[#737373]">Kênh gửi</span>
              {isDeadInWerewolf ? (
                <span className="text-[#171717]">Hồn ma</span>
              ) : isWolfNight ? (
                <span className="text-[#DC2626]">Kênh Ma Sói</span>
              ) : (
                <span className="text-[#DC2626]">Công khai</span>
              )}
            </div>
          )}

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-2.5 bg-white"
          >
            {room.chat.map((msg: ChatMessage) => {
              const isMe = msg.senderId === myPlayerId;
              const time = new Date(msg.timestamp).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              });
              if (msg.isSystem) {
                return (
                  <div
                    key={msg.id}
                    className="rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] px-3 py-1.5 text-xs text-[#737373] text-center animate-fg-fade-up"
                  >
                    {msg.text}
                  </div>
                );
              }
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 max-w-[90%] animate-fg-fade-up ${
                    isMe ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-[#737373]">
                    <span className="font-semibold text-[#171717]">{msg.senderName}</span>
                    {msg.channel === 'WOLF' && (
                      <span className="text-[#DC2626] font-bold">· SÓI</span>
                    )}
                    {msg.channel === 'GHOST' && (
                      <span className="text-[#171717] font-bold">· MA</span>
                    )}
                    <span>{time}</span>
                  </div>
                  <div
                    className={`rounded-2xl px-3.5 py-2 text-sm leading-snug break-words ${
                      msg.channel === 'WOLF'
                        ? 'bg-[#FEF2F2] border border-[#DC2626] text-[#991B1B]'
                        : isMe
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#F5F5F5] border border-[#E5E5E5] text-[#171717]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}
          </div>

          {chatError && (
            <div className="mx-3 mb-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs text-[#991B1B]">
              {chatError}
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-[#E5E5E5] bg-[#FAFAFA] p-3"
          >
            <Input
              aria-label="Nhập tin nhắn"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                isWolfNight
                  ? 'Nhắn riêng cho bầy Sói...'
                  : isDeadInWerewolf
                  ? 'Nhắn kênh Hồn ma...'
                  : 'Nhập tin nhắn trò chuyện...'
              }
              className="min-h-[42px]"
            />
            <Button type="submit" variant="primary" size="icon" aria-label="Gửi tin nhắn" className="shrink-0">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </TabsContent>

        {/* VOICE TAB */}
        <TabsContent value="voice" className="flex flex-1 flex-col gap-4 p-4 min-h-[340px]">
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Radio className={`h-4 w-4 ${voice.inVoice ? 'text-[#DC2626] animate-pulse' : 'text-[#737373]'}`} />
              <span className="text-sm font-bold text-[#171717]">
                {voice.inVoice ? 'Đang kết nối đàm thoại' : 'Đàm thoại trực tiếp'}
              </span>
            </div>

            {voice.micError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                <span>{voice.micError}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!voice.inVoice ? (
                <Button variant="primary" className="w-full" onClick={voice.joinVoice}>
                  <PhoneCall className="h-4 w-4" />
                  Tham gia Đàm thoại (Voice)
                </Button>
              ) : (
                <>
                  <Button
                    variant={voice.muted ? 'destructive' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={voice.toggleMute}
                  >
                    {voice.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#DC2626]" />}
                    <span>{voice.muted ? 'Đang tắt Mic' : 'Mic đang bật'}</span>
                  </Button>

                  <Button
                    variant={voice.deafened ? 'destructive' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={voice.toggleDeafen}
                  >
                    {voice.deafened ? (
                      <HeadphoneOff className="h-4 w-4" />
                    ) : (
                      <Headphones className="h-4 w-4 text-[#DC2626]" />
                    )}
                    <span>{voice.deafened ? 'Đang tắt Loa' : 'Loa đang bật'}</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={voice.leaveVoice}
                    aria-label="Rời kênh đàm thoại"
                  >
                    <PhoneOff className="h-4 w-4 text-[#DC2626]" />
                    Rời
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#737373]">
              Trong kênh ({room.voiceParticipants.length})
            </span>

            {room.voiceParticipants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E5E5] p-4 text-center text-xs text-[#737373]">
                Chưa có ai tham gia.
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {room.voiceParticipants.map((vp) => {
                  const speaking = Boolean(voice.speakingIds[vp.playerId] && !vp.muted);
                  return (
                    <li
                      key={vp.playerId}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                        speaking
                          ? 'border-emerald-300 bg-emerald-50'
                          : 'border-[#E5E5E5] bg-[#FAFAFA]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            speaking
                              ? 'bg-emerald-500 fg-live-dot'
                              : vp.muted
                              ? 'bg-[#DC2626]'
                              : 'bg-emerald-500'
                          }`}
                        />
                        <span className="font-medium text-[#171717]">
                          {vp.name} {vp.playerId === myPlayerId ? '(Bạn)' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#737373]">
                        {vp.muted ? (
                          <MicOff className="h-3.5 w-3.5 text-[#DC2626]" />
                        ) : (
                          <Mic className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        {vp.deafened && <HeadphoneOff className="h-3.5 w-3.5 text-[#737373]" />}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
