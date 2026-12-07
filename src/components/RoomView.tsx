import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldAlert,
  Mic,
  ArrowLeft,
} from 'lucide-react';
import type { RoomTransport } from '@/lib/roomTransport';
import { GAME_CATALOG, type ChatChannel, type PublicRoomState } from '@shared/types';
import type { WerewolfViewState } from '@shared/games/werewolf';
import { useVoiceChat } from '@/lib/useVoiceChat';
import { logSystemEvent } from '@/lib/adminService';
import {
  extractFinishedMatchPayload,
  recordMatchToSupabase,
  shouldRecordMatchForUser,
} from '@/lib/statsService';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { RulesDialog } from './RulesDialog';
import { CommunicationDock } from './CommunicationDock';
import { GAME_BRAND_REGISTRY, GameLogo } from './GameLogo';
import { TicTacToe2DView } from '@/games/tictactoe/TicTacToe2DView';
import { Chess2DView } from '@/games/chess/Chess2DView';
import { Xiangqi2DView } from '@/games/xiangqi/Xiangqi2DView';

const Monopoly3DView = lazy(() =>
  import('@/games/monopoly/Monopoly3DView').then((m) => ({ default: m.Monopoly3DView }))
);
const CaNgua3DView = lazy(() =>
  import('@/games/cangua/CaNgua3DView').then((m) => ({ default: m.CaNgua3DView }))
);
const Werewolf3DView = lazy(() =>
  import('@/games/werewolf/Werewolf3DView').then((m) => ({ default: m.Werewolf3DView }))
);
const OthelloView = lazy(() =>
  import('@/games/othello/OthelloView').then((m) => ({ default: m.OthelloView }))
);
const OAnQuanView = lazy(() =>
  import('@/games/oanquan/OAnQuanView').then((m) => ({ default: m.OAnQuanView }))
);
const ConnectFourView = lazy(() =>
  import('@/games/connectfour/ConnectFourView').then((m) => ({ default: m.ConnectFourView }))
);
const GoView = lazy(() =>
  import('@/games/go/GoView').then((m) => ({ default: m.GoView }))
);
const BattleshipView = lazy(() =>
  import('@/games/battleship/BattleshipView').then((m) => ({ default: m.BattleshipView }))
);
const Uno3DView = lazy(() =>
  import('@/games/uno/Uno3DView').then((m) => ({ default: m.Uno3DView }))
);
const ExplodingKittens3DView = lazy(() =>
  import('@/games/explodingkittens/ExplodingKittens3DView').then((m) => ({
    default: m.ExplodingKittens3DView,
  }))
);
const Dominoes3DView = lazy(() =>
  import('@/games/dominoes/Dominoes3DView').then((m) => ({ default: m.Dominoes3DView }))
);
const Splendor3DView = lazy(() =>
  import('@/games/splendor/Splendor3DView').then((m) => ({ default: m.Splendor3DView }))
);
const Catan3DView = lazy(() =>
  import('@/games/catan/Catan3DView').then((m) => ({ default: m.Catan3DView }))
);
const Codenames3DView = lazy(() =>
  import('@/games/codenames/Codenames3DView').then((m) => ({ default: m.Codenames3DView }))
);
const Spyfall3DView = lazy(() =>
  import('@/games/spyfall/Spyfall3DView').then((m) => ({ default: m.Spyfall3DView }))
);
const Avalon3DView = lazy(() =>
  import('@/games/avalon/Avalon3DView').then((m) => ({ default: m.Avalon3DView }))
);

interface RoomViewProps {
  room: PublicRoomState;
  transport: RoomTransport;
  myPlayerId: string;
  myPlayerName: string;
  authUserId?: string | null;
  onVoiceStateChange?: (inVoice: boolean) => void;
  onRequestLogin: () => void;
  onLeaveRoom: () => void;
  onStartGame: () => Promise<string | null>;
  onRematch: () => Promise<string | null>;
  onBackToLobby: () => Promise<string | null>;
  onGameAction: (action: Record<string, unknown>) => Promise<string | null>;
  onSendChat: (text: string, channel: ChatChannel) => Promise<string | null>;
  onUpdateSettings: (settings: {
    aiDifficulty?: 'easy' | 'medium' | 'hard';
    botCount?: number;
    caroBoardSize?: 3 | 25;
    goBoardSize?: 9 | 13 | 19;
  }) => Promise<string | null>;
}

export function RoomView({
  room,
  transport,
  myPlayerId,
  myPlayerName,
  authUserId,
  onVoiceStateChange,
  onRequestLogin,
  onLeaveRoom,
  onStartGame,
  onRematch,
  onBackToLobby,
  onGameAction,
  onSendChat,
  onUpdateSettings,
}: RoomViewProps) {
  const meta = GAME_CATALOG[room.gameType];
  const brand = GAME_BRAND_REGISTRY[room.gameType];
  const isHost = room.hostId === myPlayerId;
  const mySeat = room.seats.find((s) => s.playerId === myPlayerId) ?? null;

  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mobileCommOpen, setMobileCommOpen] = useState(false);
  const recordedKeysRef = useRef<Set<string>>(new Set());
  const loggedFinishRef = useRef<Set<string>>(new Set());
  const prevInVoiceRef = useRef(false);

  const finishedPayload = extractFinishedMatchPayload(room, { myPlayerId, authUserId });

  useEffect(() => {
    if (!finishedPayload) return;
    if (!loggedFinishRef.current.has(finishedPayload.dedupKey)) {
      loggedFinishRef.current.add(finishedPayload.dedupKey);
      const myRecord = finishedPayload.participants.find(
        (p) => (authUserId && p.userId === authUserId) || p.playerKey === myPlayerId
      );
      void logSystemEvent({
        eventType: 'GAME_FINISHED',
        actorSessionId: myPlayerId,
        actorName: myPlayerName,
        roomId: room.roomId,
        gameType: room.gameType,
        message: finishedPayload.summary || `Kết thúc ván ${meta.name}`,
        metadata: {
          outcome: myRecord?.outcome ?? null,
          winnerName: finishedPayload.winnerName,
          mode: room.mode,
          playerCount: room.seats.length,
        },
      });
    }
  }, [authUserId, finishedPayload, meta.name, myPlayerId, myPlayerName, room.gameType, room.mode, room.roomId, room.seats.length]);

  useEffect(() => {
    if (!shouldRecordMatchForUser(finishedPayload, authUserId) || !finishedPayload || !authUserId) {
      return;
    }
    const userDedupKey = `${authUserId}:${finishedPayload.dedupKey}`;
    if (recordedKeysRef.current.has(userDedupKey)) return;
    recordedKeysRef.current.add(userDedupKey);

    void recordMatchToSupabase(finishedPayload);
  }, [authUserId, finishedPayload]);

  // Force mute voice in Werewolf during night for non-wolves or dead players
  const wf = room.gameType === 'werewolf' && room.gameState
    ? (room.gameState as WerewolfViewState)
    : null;
  const wfMe = wf?.players.find((p) => p.playerId === myPlayerId);
  const forceVoiceMute = Boolean(
    wf &&
      wf.phase !== 'GAME_OVER' &&
      (!wfMe?.alive ||
        (wf.phase.startsWith('NIGHT_') &&
          !(wf.phase === 'NIGHT_WOLVES' && wf.myInfo?.myRole === 'WEREWOLF')))
  );

  const voice = useVoiceChat({
    transport,
    roomId: room.roomId,
    myPlayerId,
    myPlayerName,
    enabled: room.supportsVoice,
    participants: room.voiceParticipants,
    forceMute: forceVoiceMute,
  });

  useEffect(() => {
    onVoiceStateChange?.(voice.inVoice);
    if (prevInVoiceRef.current !== voice.inVoice) {
      prevInVoiceRef.current = voice.inVoice;
      void logSystemEvent({
        eventType: voice.inVoice ? 'VOICE_JOINED' : 'VOICE_LEFT',
        actorSessionId: myPlayerId,
        actorName: myPlayerName,
        roomId: room.roomId,
        gameType: room.gameType,
        message: voice.inVoice
          ? `Tham gia kênh Voice phòng ${room.roomId}`
          : `Rời kênh Voice phòng ${room.roomId}`,
      });
    }
  }, [voice.inVoice, myPlayerId, myPlayerName, onVoiceStateChange, room.gameType, room.roomId]);

  useEffect(() => {
    return () => {
      onVoiceStateChange?.(false);
    };
  }, [onVoiceStateChange]);

  const handleCopyRoomId = async () => {
    try {
      await navigator.clipboard.writeText(room.roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleStart = async () => {
    setActionError(null);
    const err = await onStartGame();
    if (err) setActionError(err);
  };

  const handleDispatch = async (action: Record<string, unknown>) => {
    setActionError(null);
    const err = await onGameAction(action);
    if (err) setActionError(err);
    return err;
  };

  const canStart =
    room.seats.length >= meta.minPlayers && room.seats.length <= meta.maxPlayers;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] min-w-0 flex-col gap-3.5 px-3 py-3 sm:gap-5 sm:px-6 sm:py-6">
      {/* Room Top Bar (Compact 2-row on mobile, inline on desktop) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-4 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-sm animate-fg-fade-up">
        <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <GameLogo
              gameType={room.gameType}
              size={34}
              decorative
              className="h-8 w-8 sm:h-9 sm:w-9 shrink-0"
            />
            <h1 className="text-sm sm:text-lg font-bold text-[#0f172a] truncate">{meta.name}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyRoomId}
              className="inline-flex min-h-[38px] items-center gap-1.5 sm:gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-bold text-[#DC2626] hover:bg-[#FEE2E2] active:scale-95 transition-all cursor-pointer"
              title="Nhấn để sao chép Room ID"
            >
              <span className="font-mono-code tracking-wider">{room.roomId}</span>
              <span key={String(copied)} className="inline-flex animate-fg-pop">
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#0D9488]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#DC2626]" />
                )}
              </span>
            </button>

            <span className="text-xs font-semibold text-[#64748b] whitespace-nowrap">
              {room.seats.length}/{meta.maxPlayers}
              <span className="hidden sm:inline"> người</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2.5">
          {room.supportsChat && (
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden min-h-[40px] min-w-[40px] px-2.5 sm:px-3.5"
              onClick={() => setMobileCommOpen((v) => !v)}
            >
              <MessageSquare className="h-4 w-4 text-[#DC2626] shrink-0" />
              <span className="sm:hidden">Chat</span>
              <span className="hidden sm:inline">Chat &amp; Voice</span>
              {voice.inVoice && <Mic className="h-3.5 w-3.5 text-[#DC2626]" />}
            </Button>
          )}

          <RulesDialog
            gameType={room.gameType}
            triggerClassName="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5"
          />

          {room.phase === 'PLAYING' && isHost && (
            <Button
              variant="secondary"
              size="sm"
              aria-label="Chơi lại"
              title="Chơi lại"
              className="min-h-[40px] sm:min-h-[44px] min-w-[40px] px-2.5 sm:px-3.5"
              onClick={onRematch}
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Chơi lại</span>
            </Button>
          )}

          {room.phase === 'PLAYING' && isHost && (
            <Button
              variant="outline"
              size="sm"
              aria-label="Về sảnh"
              title="Về sảnh chờ"
              className="min-h-[40px] sm:min-h-[44px] min-w-[40px] px-2.5 sm:px-3.5"
              onClick={onBackToLobby}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Về sảnh</span>
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="min-h-[40px] sm:min-h-[44px] min-w-[40px] px-2.5 sm:px-3.5"
            onClick={onLeaveRoom}
          >
            <LogOut className="h-4 w-4 text-[#DC2626] shrink-0" />
            <span className="sm:hidden">Rời</span>
            <span className="hidden sm:inline">Rời phòng</span>
          </Button>
        </div>
      </div>

      {actionError && (
        <div
          className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          role="alert"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span>{actionError}</span>
        </div>
      )}

      {finishedPayload && !authUserId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#64748b] shadow-sm">
          <span>Đang chơi ẩn danh — kết quả ván này không lưu vào lịch sử.</span>
          <button
            type="button"
            onClick={onRequestLogin}
            className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
          >
            Đăng nhập để lưu lịch sử
          </button>
        </div>
      )}

      {/* Main Content Area: Waiting Lobby OR Playing Board + Optional Chat/Voice Dock */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          room.supportsChat ? 'lg:grid-cols-12' : ''
        }`}
      >
        <div key={room.phase} className={`min-w-0 animate-fg-scale-in ${room.supportsChat ? 'lg:col-span-8 xl:col-span-9' : ''}`}>
          {room.phase === 'WAITING' ? (
            <Card className="overflow-hidden">
              <CardHeader className="p-5 sm:p-6 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <GameLogo
                      gameType={room.gameType}
                      size={52}
                      decorative
                      className="h-[52px] w-[52px] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-lg sm:text-xl">
                          Phòng chờ ({room.seats.length}/{meta.maxPlayers})
                        </CardTitle>
                        <span
                          className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: brand.palette.surface,
                            borderColor: brand.palette.border,
                            color: brand.palette.ink,
                          }}
                        >
                          {brand.editionTag}
                        </span>
                      </div>
                      <p className="text-sm text-[#64748b] mt-1">
                        Chia sẻ mã <span className="font-mono-code font-bold text-[#DC2626]">{room.roomId}</span> để bạn bè vào bàn.
                      </p>
                      <p className="text-xs text-[#64748b] mt-1 leading-relaxed">
                        {meta.tagline}
                      </p>
                    </div>
                  </div>
                  {!canStart && (
                    <span className="text-xs font-semibold text-[#DC2626] shrink-0">
                      Cần tối thiểu {meta.minPlayers} người
                    </span>
                  )}
                </div>
              </CardHeader>

              <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6 flex flex-col gap-6">
                {/* Seat List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {room.seats.map((seat, idx) => (
                    <div
                      key={seat.playerId}
                      className={`flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 animate-fg-scale-in ${idx < 6 ? `fg-delay-${idx + 1}` : ''}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-white shadow-xs"
                          style={{ backgroundColor: seat.color }}
                        >
                          {seat.isBot ? <Bot className="h-5 w-5" /> : seat.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-[#0f172a]">
                              {seat.name}
                            </span>
                            {seat.playerId === myPlayerId && (
                              <span className="text-[11px] font-semibold text-[#DC2626]">(Bạn)</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#64748b]">
                            {seat.isHost && (
                              <span className="inline-flex items-center gap-1 text-[#DC2626] font-semibold">
                                <Crown className="h-3 w-3" /> Chủ phòng
                              </span>
                            )}
                            {seat.isBot && <span className="text-[#64748b] font-medium">AI Bot</span>}
                            {!seat.connected && (
                              <span className="text-[#991B1B] font-semibold">Mất kết nối</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          seat.connected ? 'bg-[#0D9488] fg-live-dot' : 'bg-[#DC2626]'
                        }`}
                        title={seat.connected ? 'Trực tuyến' : 'Mất kết nối'}
                      />
                    </div>
                  ))}

                  {/* Empty open slots */}
                  {Array.from(
                    { length: Math.max(0, meta.maxPlayers - room.seats.length) },
                    (_, i) => (
                      <div
                        key={`empty-${i}`}
                        className="flex items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-xs text-[#64748b] animate-pulse"
                      >
                        Đang chờ...
                      </div>
                    )
                  )}
                </div>

                {/* Board size selector for Tic-Tac-Toe in Waiting Room */}
                {room.gameType === 'tictactoe' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                      Chế độ bàn cờ:
                    </span>
                    {isHost ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {([3, 25] as const).map((sz) => (
                          <Button
                            key={sz}
                            size="sm"
                            variant={(room.settings.caroBoardSize ?? 3) === sz ? 'primary' : 'outline'}
                            onClick={() => onUpdateSettings({ caroBoardSize: sz })}
                          >
                            {sz === 3 ? '3×3 (3 quân thắng)' : '25×25 (5 quân thắng)'}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-sm font-bold text-[#0f172a]">
                        {(room.settings.caroBoardSize ?? 3) === 25
                          ? '25×25 Cờ Ca-rô (5 quân thắng)'
                          : '3×3 Cổ điển (3 quân thắng)'}
                      </span>
                    )}
                  </div>
                )}

                {/* Board size selector for Go in Waiting Room */}
                {room.gameType === 'go' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                      Kích thước bàn Cờ Vây:
                    </span>
                    {isHost ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {([9, 13, 19] as const).map((sz) => (
                          <Button
                            key={sz}
                            size="sm"
                            variant={(room.settings.goBoardSize ?? 9) === sz ? 'primary' : 'outline'}
                            onClick={() => onUpdateSettings({ goBoardSize: sz })}
                          >
                            {sz === 9 ? '9×9 Nhanh' : sz === 13 ? '13×13 Trung' : '19×19 Chuẩn'}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-sm font-bold text-[#0f172a]">
                        Bàn {room.settings.goBoardSize ?? 9}×{room.settings.goBoardSize ?? 9}
                      </span>
                    )}
                  </div>
                )}

                {/* Host AI controls if in AI mode */}
                {isHost && room.mode === 'ai' && meta.supportsAI && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                        Độ khó AI:
                      </span>
                      {(['easy', 'medium', 'hard'] as const).map((d) => (
                        <Button
                          key={d}
                          size="sm"
                          variant={room.settings.aiDifficulty === d ? 'primary' : 'outline'}
                          onClick={() => onUpdateSettings({ aiDifficulty: d })}
                        >
                          {d === 'easy' ? 'Dễ' : d === 'medium' ? 'Trung bình' : 'Khó'}
                        </Button>
                      ))}
                    </div>

                    {meta.maxPlayers > 2 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#64748b]">Số Bot:</span>
                        {Array.from({ length: Math.max(1, meta.maxPlayers - 1) }, (_, i) => i + 1).map((cnt) => (
                          <Button
                            key={cnt}
                            size="sm"
                            variant={room.settings.botCount === cnt ? 'primary' : 'outline'}
                            onClick={() => onUpdateSettings({ botCount: cnt })}
                          >
                            {cnt}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Start Action */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
                  <p className="text-sm text-[#64748b]">
                    {isHost
                      ? canStart
                        ? 'Đã đủ người chơi.'
                        : `Cần thêm ${meta.minPlayers - room.seats.length} người nữa.`
                      : 'Đang chờ chủ phòng bắt đầu...'}
                  </p>

                  {isHost && (
                    <Button
                      variant="primary"
                      size="lg"
                      disabled={!canStart}
                      onClick={handleStart}
                    >
                      <Play className="h-5 w-5" />
                      Bắt đầu ván đấu
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="w-full min-w-0">
              {room.gameType === 'tictactoe' && (
                <TicTacToe2DView
                  room={room}
                  mySeatIndex={mySeat?.seatIndex ?? -1}
                  onAction={handleDispatch}
                  onRematch={onRematch}
                />
              )}
              {room.gameType === 'chess' && (
                <Chess2DView
                  room={room}
                  mySeatIndex={mySeat?.seatIndex ?? -1}
                  onAction={handleDispatch}
                  onRematch={onRematch}
                />
              )}
              {room.gameType === 'xiangqi' && (
                <Xiangqi2DView
                  room={room}
                  mySeatIndex={mySeat?.seatIndex ?? -1}
                  onAction={handleDispatch}
                  onRematch={onRematch}
                />
              )}
              {room.gameType !== 'tictactoe' &&
                room.gameType !== 'chess' &&
                room.gameType !== 'xiangqi' && (
                <Suspense
                  fallback={
                    <div className="flex h-[540px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white text-sm font-medium text-[#475569]">
                      <GameLogo
                        gameType={room.gameType}
                        size={56}
                        decorative
                        className="animate-fg-pop"
                      />
                      <span>Đang khởi tạo bàn chơi {meta.name}...</span>
                    </div>
                  }
                >
                  {room.gameType === 'monopoly' && (
                    <Monopoly3DView
                      room={room}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'cangua' && (
                    <CaNgua3DView
                      room={room}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'werewolf' && (
                    <Werewolf3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'othello' && (
                    <OthelloView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'oanquan' && (
                    <OAnQuanView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'connectfour' && (
                    <ConnectFourView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'go' && (
                    <GoView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'battleship' && (
                    <BattleshipView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'uno' && (
                    <Uno3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'explodingkittens' && (
                    <ExplodingKittens3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'dominoes' && (
                    <Dominoes3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'splendor' && (
                    <Splendor3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'catan' && (
                    <Catan3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'codenames' && (
                    <Codenames3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'spyfall' && (
                    <Spyfall3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                  {room.gameType === 'avalon' && (
                    <Avalon3DView
                      room={room}
                      myPlayerId={myPlayerId}
                      mySeatIndex={mySeat?.seatIndex ?? -1}
                      speakingIds={voice.speakingIds}
                      onAction={handleDispatch}
                      onRematch={onRematch}
                    />
                  )}
                </Suspense>
              )}
            </div>
          )}
        </div>

        {/* Integrated Chat + Voice Dock for 3D Games */}
        {room.supportsChat && (
          <div
            className={`min-w-0 lg:col-span-4 xl:col-span-3 ${
              mobileCommOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <CommunicationDock
              room={room}
              myPlayerId={myPlayerId}
              onSendChat={onSendChat}
              voice={voice}
            />
          </div>
        )}
      </div>
    </div>
  );
}
