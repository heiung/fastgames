import { useEffect, useState } from 'react';
import { Bot, Grid3X3, Sparkles, Users, AlertCircle, Play } from 'lucide-react';
import {
  GAME_CATALOG,
  type AIDifficulty,
  type GameType,
  type GoBoardSize,
  type PlayMode,
  type TicTacToeBoardSize,
} from '@shared/types';
import { generateRoomId, isValidRoomIdForGame } from '@shared/roomId';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { GAME_BRAND_REGISTRY, GameLogo } from './GameLogo';

interface CreateRoomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gameType: GameType | null;
  initialMode?: PlayMode;
  onSubmit: (payload: {
    gameType: GameType;
    mode: PlayMode;
    customRoomId?: string;
    aiDifficulty: AIDifficulty;
    botCount: number;
    caroBoardSize?: TicTacToeBoardSize;
    goBoardSize?: GoBoardSize;
    autoStart: boolean;
  }) => Promise<string | null>;
}

export function CreateRoomDialog({
  open,
  onOpenChange,
  gameType,
  initialMode = 'friends',
  onSubmit,
}: CreateRoomDialogProps) {
  const meta = gameType ? GAME_CATALOG[gameType] : null;
  const [mode, setMode] = useState<PlayMode>(initialMode);
  const [roomDigits, setRoomDigits] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('medium');
  const [botCount, setBotCount] = useState(1);
  const [caroBoardSize, setCaroBoardSize] = useState<TicTacToeBoardSize>(3);
  const [goBoardSize, setGoBoardSize] = useState<GoBoardSize>(9);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!meta || !gameType) return;
    setMode(meta.supportsAI ? initialMode : 'friends');
    setRoomDigits(generateRoomId(gameType).slice(2));
    setBotCount(meta.maxPlayers === 2 ? 1 : Math.min(3, Math.max(1, meta.maxPlayers - 1)));
    setCaroBoardSize(3);
    setGoBoardSize(9);
    setError(null);
  }, [gameType, initialMode, meta, open]);

  if (!meta || !gameType) return null;

  const brand = GAME_BRAND_REGISTRY[gameType];
  const prefix = meta.roomPrefix;
  const fullRoomId = `${prefix}${roomDigits}`;
  const validRoom = roomDigits.length === 6 && isValidRoomIdForGame(fullRoomId, gameType);
  const maxBots = Math.max(1, meta.maxPlayers - 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validRoom) {
      setError(`Vui lòng nhập đủ 6 chữ số sau tiền tố ${prefix} (VD: ${prefix}123456).`);
      return;
    }
    setSubmitting(true);
    setError(null);
    const err = await onSubmit({
      gameType,
      mode,
      customRoomId: fullRoomId,
      aiDifficulty,
      botCount: mode === 'ai' ? botCount : 0,
      caroBoardSize: gameType === 'tictactoe' ? caroBoardSize : undefined,
      goBoardSize: gameType === 'go' ? goBoardSize : undefined,
      autoStart: mode === 'ai',
    });
    setSubmitting(false);
    if (err) setError(err);
    else onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-4 sm:p-6">
        <div className="flex items-start gap-3.5 pr-8 pb-4 border-b border-[#E2E8F0]">
          <GameLogo
            gameType={gameType}
            size={52}
            decorative
            className="h-[52px] w-[52px] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <DialogTitle className="pr-0 leading-tight">{meta.name}</DialogTitle>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
            <DialogDescription className="mt-1.5">
              {meta.minPlayers === meta.maxPlayers
                ? `${meta.minPlayers} người`
                : `${meta.minPlayers}–${meta.maxPlayers} người`}{' '}
              · {meta.dimension} · Mã {prefix}
            </DialogDescription>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
          {/* Play mode selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
              Chế độ chơi
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMode('friends')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl border px-2.5 py-2.5 sm:p-3 text-xs sm:text-sm font-semibold text-center leading-tight transition-all cursor-pointer ${
                  mode === 'friends'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748b] hover:border-[#DC2626] hover:text-[#0f172a]'
                }`}
              >
                <Users className={`h-4 w-4 shrink-0 ${mode === 'friends' ? 'text-white' : 'text-[#DC2626]'}`} />
                <span>Chơi cùng Bạn bè</span>
              </button>

              <button
                type="button"
                disabled={!meta.supportsAI}
                onClick={() => meta.supportsAI && setMode('ai')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl border px-2.5 py-2.5 sm:p-3 text-xs sm:text-sm font-semibold text-center leading-tight transition-all ${
                  !meta.supportsAI
                    ? 'border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
                    : mode === 'ai'
                    ? 'border-[#DC2626] bg-[#DC2626] text-white cursor-pointer'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748b] hover:border-[#DC2626] hover:text-[#0f172a] cursor-pointer'
                }`}
              >
                <Bot className={`h-4 w-4 shrink-0 ${mode === 'ai' && meta.supportsAI ? 'text-white' : 'text-[#DC2626]'}`} />
                <span>{meta.supportsAI ? 'Đấu với Máy' : 'Chỉ bạn bè'}</span>
              </button>
            </div>
          </div>

          {/* Board size selector for Tic-Tac-Toe (3x3 vs 25x25) */}
          {gameType === 'tictactoe' && (
            <div className="flex flex-col gap-2 animate-fg-fade-up">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Chế độ bàn cờ
              </span>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {(
                  [
                    [3, '3×3 Cổ điển', '3 quân liên tiếp thắng'],
                    [25, '25×25 Cờ Ca-rô', '5 quân liên tiếp thắng'],
                  ] as const
                ).map(([size, title, sub]) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setCaroBoardSize(size)}
                    className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 py-2 text-center transition-all cursor-pointer ${
                      caroBoardSize === size
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626] ring-1 ring-[#DC2626]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0f172a] hover:border-[#DC2626]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                      <Grid3X3 className="h-3.5 w-3.5 shrink-0" />
                      {title}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748b]">{sub}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Board size selector for Go (9x9, 13x13, 19x19) */}
          {gameType === 'go' && (
            <div className="flex flex-col gap-2 animate-fg-fade-up">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Kích thước bàn Cờ Vây
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    [9, '9×9', 'Đánh nhanh'],
                    [13, '13×13', 'Tiêu chuẩn vừa'],
                    [19, '19×19', 'Chuyên nghiệp'],
                  ] as const
                ).map(([size, title, sub]) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setGoBoardSize(size)}
                    className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 text-center transition-all cursor-pointer ${
                      goBoardSize === size
                        ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626] ring-1 ring-[#DC2626]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0f172a] hover:border-[#DC2626]'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold">{title}</span>
                    <span className="text-[10px] font-medium text-[#64748b]">{sub}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Room ID customization (locked game prefix + 6 digits) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="create-room-id"
                className="text-xs font-semibold uppercase tracking-wider text-[#64748b]"
              >
                Mã Phòng ({prefix} + 6 số)
              </label>
              <button
                type="button"
                onClick={() => setRoomDigits(generateRoomId(gameType).slice(2))}
                className="group inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] active:scale-95 transition-all cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
                Tạo mã mới
              </button>
            </div>
            <div className="flex min-h-[44px] items-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 transition-colors focus-within:bg-white focus-within:border-[#DC2626]">
              <span className="font-mono-code text-base font-bold tracking-widest text-[#DC2626] select-none pr-1">
                {prefix}
              </span>
              <input
                id="create-room-id"
                inputMode="numeric"
                value={roomDigits}
                onChange={(e) => {
                  const raw = e.target.value.toUpperCase();
                  const stripped = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;
                  setRoomDigits(stripped.replace(/\D/g, '').slice(0, 6));
                  if (error) setError(null);
                }}
                maxLength={8}
                placeholder="123456"
                className="w-full bg-transparent font-mono-code text-base tracking-widest text-[#0f172a] placeholder:text-[#94A3B8] focus:outline-none"
              />
            </div>
            <p className={`text-xs ${validRoom ? 'text-[#64748b]' : 'text-[#DC2626] font-semibold'}`}>
              {validRoom
                ? `Mã phòng đầy đủ: ${fullRoomId}`
                : `Nhập đủ 6 chữ số sau tiền tố ${prefix} (VD: ${prefix}123456)`}
            </p>
          </div>

          {/* AI options */}
          {mode === 'ai' && meta.supportsAI && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col gap-4 animate-fg-fade-up">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                  Độ khó AI
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['easy', 'Dễ'],
                      ['medium', 'Trung bình'],
                      ['hard', 'Khó'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAiDifficulty(val)}
                      className={`min-h-[44px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        aiDifficulty === val
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#64748b] hover:border-[#DC2626] hover:text-[#DC2626]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {meta.maxPlayers > 2 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                    Số lượng Bot ({botCount + 1} người chơi)
                  </span>
                  <div className="flex gap-2">
                    {Array.from({ length: maxBots }, (_, idx) => idx + 1).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setBotCount(cnt)}
                        className={`flex-1 min-h-[44px] rounded-lg border text-xs font-bold cursor-pointer ${
                          botCount === cnt
                            ? 'border-[#DC2626] bg-[#DC2626] text-white'
                            : 'border-[#E2E8F0] bg-white text-[#64748b] hover:border-[#DC2626]'
                        }`}
                      >
                        {cnt} Bot
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm text-[#991B1B] animate-fg-scale-in">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-1">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button type="submit" variant="primary" disabled={submitting} className="w-full sm:w-auto">
              <Play className="h-4 w-4 shrink-0" />
              {submitting
                ? 'Đang mở phòng...'
                : mode === 'ai'
                ? 'Vào bàn đấu AI ngay'
                : 'Tạo phòng chờ bạn bè'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
