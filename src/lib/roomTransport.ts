import type {
  AIDifficulty,
  ChatChannel,
  GameType,
  PlayMode,
  PublicRoomState,
  RoomSettings,
} from '@shared/types';

export interface CreateRoomParams {
  playerId: string;
  playerName: string;
  gameType: GameType;
  mode: PlayMode;
  customRoomId?: string;
  settings?: Partial<RoomSettings>;
  autoStart?: boolean;
}

export interface RoomActionResponse {
  ok: boolean;
  roomId?: string;
  state?: PublicRoomState;
  error?: string;
}

export type VoiceSignalPayload = {
  type: 'offer' | 'answer' | 'candidate';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export interface RoomTransport {
  readonly mode: 'firebase' | 'socket';
  isConnected(): boolean;
  onConnectionChange(cb: (connected: boolean) => void): () => void;
  onRoomState(cb: (state: PublicRoomState) => void): () => void;

  createRoom(params: CreateRoomParams): Promise<RoomActionResponse>;
  joinRoom(roomId: string, playerId: string, playerName: string): Promise<RoomActionResponse>;
  leaveRoom(roomId: string, playerId: string): Promise<void>;
  startGame(roomId: string, playerId: string): Promise<{ ok: boolean; error?: string }>;
  rematch(roomId: string, playerId: string): Promise<{ ok: boolean; error?: string }>;
  backToLobby(roomId: string, playerId: string): Promise<{ ok: boolean; error?: string }>;
  updateSettings(
    roomId: string,
    playerId: string,
    settings: Partial<RoomSettings>
  ): Promise<{ ok: boolean; error?: string }>;

  sendGameAction(
    roomId: string,
    playerId: string,
    action: Record<string, unknown>
  ): Promise<{ ok: boolean; error?: string }>;
  sendChat(
    roomId: string,
    playerId: string,
    text: string,
    channel: ChatChannel
  ): Promise<{ ok: boolean; error?: string }>;

  // WebRTC Voice Call signaling
  joinVoice(
    roomId: string,
    playerId: string,
    playerName: string,
    muted: boolean,
    deafened: boolean
  ): Promise<{ ok: boolean; error?: string }>;
  leaveVoice(roomId: string, playerId: string): Promise<void>;
  updateVoiceState(roomId: string, playerId: string, muted: boolean, deafened: boolean): Promise<void>;
  sendVoiceSignal(
    roomId: string,
    fromPlayerId: string,
    targetPlayerId: string,
    signal: VoiceSignalPayload
  ): Promise<void>;
  onVoicePeerJoined(cb: (payload: { playerId: string; name: string }) => void): () => void;
  onVoicePeerLeft(cb: (payload: { playerId: string }) => void): () => void;
  onVoiceSignal(
    cb: (payload: { fromPlayerId: string; signal: VoiceSignalPayload }) => void
  ): () => void;
}
