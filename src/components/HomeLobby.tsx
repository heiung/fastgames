import { useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Anchor,
  ArrowRight,
  Bot,
  Box,
  CircleDot,
  Columns4,
  Crown,
  Dices,
  Eye,
  Flame,
  Gem,
  Grid3X3,
  Hexagon,
  Layers,
  Moon,
  PlusCircle,
  RectangleHorizontal,
  Search,
  Shield,
  Sparkles,
  Swords,
  AlertCircle,
  Compass,
} from 'lucide-react';
import {
  ALL_GAME_TYPES,
  GAME_CATALOG,
  type GameCategory,
  type GameType,
  type PlayMode,
} from '@shared/types';
import { getGameByRoomId, isValidRoomId, normalizeRoomId } from '@shared/roomId';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { RulesDialog } from './RulesDialog';
import { LeaderboardSection } from './LeaderboardSection';

interface HomeLobbyProps {
  authUser: User | null;
  onRequestLogin: () => void;
  onJoinRoom: (roomId: string) => Promise<string | null>;
  onOpenCreate: (gameType: GameType, mode: PlayMode) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | GameCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'strategy', label: 'Cờ & Đối kháng' },
  { id: 'family', label: 'Bài & Gia đình' },
  { id: 'euro', label: 'Chiến thuật Phát triển' },
  { id: 'party', label: 'Nhóm đông & Suy luận' },
];

export const GAME_CARD_ACCENTS: Record<
  GameType,
  { iconBox: string; iconText: string; bar: string }
> = {
  tictactoe: { iconBox: 'bg-emerald-50 border-emerald-200', iconText: 'text-emerald-600', bar: 'bg-emerald-500' },
  chess: { iconBox: 'bg-blue-50 border-blue-200', iconText: 'text-blue-600', bar: 'bg-blue-500' },
  xiangqi: { iconBox: 'bg-red-50 border-red-200', iconText: 'text-[#DC2626]', bar: 'bg-[#DC2626]' },
  othello: { iconBox: 'bg-teal-50 border-teal-200', iconText: 'text-teal-600', bar: 'bg-teal-500' },
  oanquan: { iconBox: 'bg-amber-50 border-amber-200', iconText: 'text-amber-700', bar: 'bg-amber-600' },
  connectfour: { iconBox: 'bg-yellow-50 border-yellow-200', iconText: 'text-yellow-600', bar: 'bg-yellow-500' },
  go: { iconBox: 'bg-slate-100 border-slate-300', iconText: 'text-slate-800', bar: 'bg-slate-700' },
  battleship: { iconBox: 'bg-sky-50 border-sky-200', iconText: 'text-sky-600', bar: 'bg-sky-500' },
  monopoly: { iconBox: 'bg-amber-50 border-amber-200', iconText: 'text-amber-600', bar: 'bg-amber-500' },
  cangua: { iconBox: 'bg-violet-50 border-violet-200', iconText: 'text-violet-600', bar: 'bg-violet-500' },
  uno: { iconBox: 'bg-rose-50 border-rose-200', iconText: 'text-rose-600', bar: 'bg-rose-500' },
  explodingkittens: { iconBox: 'bg-orange-50 border-orange-200', iconText: 'text-orange-600', bar: 'bg-orange-500' },
  dominoes: { iconBox: 'bg-zinc-100 border-zinc-300', iconText: 'text-zinc-800', bar: 'bg-zinc-700' },
  splendor: { iconBox: 'bg-purple-50 border-purple-200', iconText: 'text-purple-600', bar: 'bg-purple-500' },
  catan: { iconBox: 'bg-lime-50 border-lime-200', iconText: 'text-lime-700', bar: 'bg-lime-600' },
  werewolf: { iconBox: 'bg-indigo-50 border-indigo-200', iconText: 'text-indigo-600', bar: 'bg-indigo-500' },
  codenames: { iconBox: 'bg-red-50 border-red-200', iconText: 'text-[#DC2626]', bar: 'bg-[#DC2626]' },
  spyfall: { iconBox: 'bg-cyan-50 border-cyan-200', iconText: 'text-cyan-600', bar: 'bg-cyan-500' },
  avalon: { iconBox: 'bg-indigo-50 border-indigo-200', iconText: 'text-indigo-700', bar: 'bg-indigo-600' },
};

export function renderGameIcon(gameType: GameType, sizeClass = 'h-6 w-6') {
  const cls = `${sizeClass} ${GAME_CARD_ACCENTS[gameType].iconText}`;
  switch (gameType) {
    case 'tictactoe':
      return <Grid3X3 className={cls} />;
    case 'chess':
      return <Crown className={cls} />;
    case 'xiangqi':
      return <Swords className={cls} />;
    case 'othello':
      return <CircleDot className={cls} />;
    case 'oanquan':
      return <Sparkles className={cls} />;
    case 'connectfour':
      return <Columns4 className={cls} />;
    case 'go':
      return <Compass className={cls} />;
    case 'battleship':
      return <Anchor className={cls} />;
    case 'monopoly':
      return <Box className={cls} />;
    case 'cangua':
      return <Dices className={cls} />;
    case 'uno':
      return <Layers className={cls} />;
    case 'explodingkittens':
      return <Flame className={cls} />;
    case 'dominoes':
      return <RectangleHorizontal className={cls} />;
    case 'splendor':
      return <Gem className={cls} />;
    case 'catan':
      return <Hexagon className={cls} />;
    case 'werewolf':
      return <Moon className={cls} />;
    case 'codenames':
      return <Search className={cls} />;
    case 'spyfall':
      return <Eye className={cls} />;
    case 'avalon':
      return <Shield className={cls} />;
  }
}

export function HomeLobby({
  authUser,
  onRequestLogin,
  onJoinRoom,
  onOpenCreate,
}: HomeLobbyProps) {
  const [roomCode, setRoomCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [category, setCategory] = useState<'all' | GameCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const detectedGame = getGameByRoomId(roomCode);

  const visibleGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_GAME_TYPES.filter((id) => {
      const meta = GAME_CATALOG[id];
      if (category !== 'all' && meta.category !== category) return false;
      if (!q) return true;
      return (
        meta.name.toLowerCase().includes(q) ||
        meta.englishName.toLowerCase().includes(q) ||
        meta.roomPrefix.toLowerCase().includes(q) ||
        meta.tagline.toLowerCase().includes(q)
      );
    });
  }, [category, searchQuery]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomId(roomCode);
    if (!isValidRoomId(cleaned) || !getGameByRoomId(cleaned)) {
      setJoinError(
        'Mã phòng không hợp lệ — bắt đầu bằng 2 chữ mã trò chơi (VD: CH, OT, UN, CT, AV) + 6 số.'
      );
      return;
    }
    setJoining(true);
    setJoinError(null);
    const err = await onJoinRoom(cleaned);
    setJoining(false);
    if (err) setJoinError(err);
  };

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
      {/* Red–White Primary Hero + High-Contrast Room Ticket */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E5E5E5] bg-gradient-to-br from-white via-white to-[#FEF2F2] p-4 sm:p-8 shadow-sm animate-fg-fade-up">
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          className="pointer-events-none select-none absolute -right-4 -top-6 h-28 w-28 text-[#DC2626] opacity-[0.07] animate-fg-float"
          fill="none"
        >
          <polygon points="60,12 106,38 60,64 14,38" fill="currentColor" />
          <polygon points="14,44 58,69 58,110 14,85" fill="currentColor" opacity="0.7" />
          <polygon points="62,69 106,44 106,85 62,110" fill="currentColor" opacity="0.45" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 80 80"
          className="pointer-events-none select-none hidden sm:block absolute left-[46%] -bottom-5 h-20 w-20 text-[#DC2626] opacity-[0.06] animate-fg-float-delayed"
          fill="none"
        >
          <rect x="14" y="14" width="52" height="52" rx="14" stroke="currentColor" strokeWidth="6" />
          <circle cx="40" cy="40" r="8" fill="currentColor" />
        </svg>

        <div className="relative z-10 grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 flex flex-col gap-2.5 sm:gap-3 animate-fg-fade-up fg-delay-1">
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#171717] leading-tight">
              Chơi <span className="text-[#DC2626]">19 Trò Chơi Bàn Cờ</span> cùng bạn bè qua Room ID
            </h1>

            <p className="text-sm sm:text-base text-[#737373] max-w-2xl leading-relaxed">
              Tạo bàn mới hoặc nhập mã theo từng trò chơi (VD:{' '}
              <span className="font-mono-code font-bold text-[#171717]">CH123456</span>,{' '}
              <span className="font-mono-code font-bold text-[#171717]">UN123456</span>,{' '}
              <span className="font-mono-code font-bold text-[#171717]">CT123456</span>) để vào phòng trực tuyến.
            </p>
          </div>

          <div className="lg:col-span-5 animate-fg-scale-in fg-delay-2">
            <div className="fg-ticket-sheen rounded-2xl border border-[#27272A] bg-[#18181B] p-4 sm:p-5 text-white shadow-md flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="lobby-room-code" className="text-sm font-bold text-white">
                  Tham gia bằng Room ID
                </label>
                {detectedGame && (
                  <span
                    key={detectedGame}
                    className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-xs font-semibold text-emerald-300 truncate animate-fg-pop"
                  >
                    {GAME_CATALOG[detectedGame].name}
                  </span>
                )}
              </div>

              <form onSubmit={handleJoinSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  id="lobby-room-code"
                  aria-label="Nhập mã phòng"
                  value={roomCode}
                  onChange={(e) => {
                    setRoomCode(e.target.value.toUpperCase());
                    if (joinError) setJoinError(null);
                  }}
                  maxLength={8}
                  placeholder="VD: CH123456"
                  className="font-mono-code uppercase tracking-widest text-base bg-white text-[#171717] border-white"
                />
                <Button type="submit" variant="primary" disabled={joining} className="group shrink-0">
                  <span>{joining ? 'Đang vào...' : 'Vào phòng'}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Button>
              </form>

              {joinError && (
                <div
                  className="flex items-start gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B] animate-fg-scale-in"
                  role="alert"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                  <span>{joinError}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section with Category Filters & Instant Search */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl sm:text-2xl font-bold text-[#171717] animate-fg-fade-up fg-delay-1">
            Danh sách trò chơi ({visibleGames.length}/{ALL_GAME_TYPES.length})
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]" />
            <Input
              aria-label="Tìm trò chơi"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên game hoặc mã (UN, CT...)"
              className="pl-9 h-10 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? ALL_GAME_TYPES.length
                : ALL_GAME_TYPES.filter((id) => GAME_CATALOG[id].category === tab.id).length;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
                  active
                    ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-sm'
                    : 'border-[#E5E5E5] bg-white text-[#737373] hover:bg-[#FEF2F2] hover:text-[#DC2626] hover:border-[#FECACA]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {visibleGames.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white p-8 text-center text-sm text-[#737373]">
            Không tìm thấy trò chơi khớp với "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleGames.map((gameId, idx) => {
              const meta = GAME_CATALOG[gameId];
              const playerRange =
                meta.minPlayers === meta.maxPlayers
                  ? `${meta.minPlayers} người`
                  : `${meta.minPlayers}–${meta.maxPlayers} người`;
              const summaryLine = [
                playerRange,
                meta.dimension,
                meta.supportsVoice ? 'Chat & Đàm thoại' : null,
                `Mã ${meta.roomPrefix}`,
              ]
                .filter(Boolean)
                .join(' · ');

              const accent = GAME_CARD_ACCENTS[gameId];
              const delayCls = `fg-delay-${(idx % 6) + 1}`;

              return (
                <Card
                  key={gameId}
                  className={`group fg-card-interactive animate-fg-fade-up ${delayCls} flex flex-col justify-between hover:border-[#DC2626]`}
                >
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${accent.iconBox} transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6`}
                      >
                        {renderGameIcon(gameId)}
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="truncate transition-colors duration-200 group-hover:text-[#DC2626]">
                          {meta.name}
                        </CardTitle>
                        <p className="text-xs font-medium text-[#737373] mt-0.5">{summaryLine}</p>
                      </div>
                    </div>
                    <p className="text-sm text-[#737373] leading-relaxed mt-3">{meta.tagline}</p>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3 pt-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 pt-3 border-t border-[#E5E5E5]">
                      {meta.supportsAI && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 min-h-[44px] px-2 sm:px-3.5 text-xs gap-1.5"
                          onClick={() => onOpenCreate(gameId, 'ai')}
                        >
                          <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#DC2626]" />
                          Đấu Máy
                        </Button>
                      )}

                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1 min-h-[44px] px-2 sm:px-3.5 text-xs gap-1.5"
                        onClick={() => onOpenCreate(gameId, 'friends')}
                      >
                        <PlusCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                        Tạo phòng
                      </Button>

                      <RulesDialog
                        gameType={gameId}
                        triggerLabel="Luật"
                        triggerClassName="px-2 sm:px-3.5 text-xs gap-1.5 shrink-0"
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <LeaderboardSection authUser={authUser} onRequestLogin={onRequestLogin} />
    </main>
  );
}
