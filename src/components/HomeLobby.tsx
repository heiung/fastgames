import { useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Palette,
  PlusCircle,
  Search,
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
import { BrandLogo } from './BrandLogo';
import { GAME_BRAND_REGISTRY, GameLogo } from './GameLogo';

interface HomeLobbyProps {
  authUser: User | null;
  onRequestLogin: () => void;
  onJoinRoom: (roomId: string) => Promise<string | null>;
  onOpenCreate: (gameType: GameType, mode: PlayMode) => void;
  onOpenBrand?: () => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | GameCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'strategy', label: 'Cờ & Đối kháng' },
  { id: 'family', label: 'Bài & Gia đình' },
  { id: 'euro', label: 'Chiến thuật Phát triển' },
  { id: 'party', label: 'Nhóm đông & Suy luận' },
];

export function HomeLobby({
  authUser,
  onRequestLogin,
  onJoinRoom,
  onOpenCreate,
  onOpenBrand,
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
      {/* Midnight Hero + Light Room Ticket */}
      <section className="relative overflow-hidden rounded-2xl border border-[#1E293B] bg-[#0F172A] p-4 sm:p-8 text-white shadow-sm animate-fg-fade-up">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-2 -top-3 rotate-6 opacity-20 animate-fg-float"
        >
          <GameLogo gameType="chess" size={64} decorative />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-4 -bottom-4 -rotate-6 opacity-20 animate-fg-float-delayed"
        >
          <GameLogo gameType="uno" size={52} decorative />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden sm:block absolute left-[46%] -top-4 rotate-8 opacity-20 animate-fg-float-delayed"
        >
          <GameLogo gameType="splendor" size={48} decorative />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden sm:block absolute left-[38%] -bottom-5 -rotate-8 opacity-20 animate-fg-float"
        >
          <GameLogo gameType="othello" size={56} decorative />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden sm:block absolute right-[42%] top-1/2 -translate-y-1/2 rotate-6 opacity-15 animate-fg-float"
        >
          <GameLogo gameType="cangua" size={44} decorative />
        </div>

        <div className="relative z-10 grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 flex flex-col gap-2.5 sm:gap-3 animate-fg-fade-up fg-delay-1">
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
              Chơi <span className="text-[#FBBF24]">19 Trò Chơi Bàn Cờ</span> cùng bạn bè qua Room ID
            </h1>

            <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl leading-relaxed">
              Tạo bàn mới hoặc nhập mã theo từng trò chơi (VD:{' '}
              <span className="font-mono-code font-bold text-[#F8FAFC]">CH123456</span>,{' '}
              <span className="font-mono-code font-bold text-[#F8FAFC]">UN123456</span>,{' '}
              <span className="font-mono-code font-bold text-[#F8FAFC]">CT123456</span>) để vào phòng trực tuyến.
            </p>
          </div>

          <div className="lg:col-span-5 animate-fg-scale-in fg-delay-2">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 text-[#0F172A] shadow-md flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="lobby-room-code" className="text-sm font-bold text-[#0F172A]">
                  Tham gia bằng Room ID
                </label>
                {detectedGame && (
                  <span
                    key={detectedGame}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] pl-1 pr-2.5 py-0.5 text-xs font-bold text-[#0F172A] truncate animate-fg-pop"
                  >
                    <GameLogo gameType={detectedGame} size={20} decorative className="shrink-0" />
                    <span className="truncate">{GAME_CATALOG[detectedGame].name}</span>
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
                  className="font-mono-code uppercase tracking-widest text-base bg-[#F8FAFC] text-[#0F172A] border-[#CBD5E1]"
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
          <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] animate-fg-fade-up fg-delay-1">
            Danh sách trò chơi ({visibleGames.length}/{ALL_GAME_TYPES.length})
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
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
                    ? 'border-[#0F172A] bg-[#0F172A] text-white shadow-sm'
                    : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] hover:border-[#CBD5E1]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {visibleGames.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748b]">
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
              ]
                .filter(Boolean)
                .join(' · ');

              const brand = GAME_BRAND_REGISTRY[gameId];
              const delayCls = `fg-delay-${(idx % 6) + 1}`;

              return (
                <Card
                  key={gameId}
                  style={{ ['--game-hue' as string]: brand.palette.primary }}
                  className={`group fg-card-interactive animate-fg-fade-up ${delayCls} overflow-hidden flex flex-col justify-between hover:border-[var(--game-hue)]`}
                >
                  <div>
                    <CardHeader>
                      <div className="flex items-start gap-3.5">
                        <GameLogo
                          gameType={gameId}
                          size={52}
                          decorative
                          className="h-[52px] w-[52px] shrink-0 transition-transform duration-300 ease-out group-hover:scale-105"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="truncate transition-colors duration-200 group-hover:text-[var(--game-hue)]">
                              {meta.name}
                            </CardTitle>
                            <span
                              className="font-mono-code shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-wider"
                              style={{
                                backgroundColor: brand.palette.surface,
                                borderColor: brand.palette.border,
                                color: brand.palette.ink,
                              }}
                            >
                              {meta.roomPrefix}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight"
                              style={{
                                backgroundColor: brand.palette.surface,
                                borderColor: brand.palette.border,
                                color: brand.palette.ink,
                              }}
                            >
                              {brand.editionTag}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#64748b] mt-1.5">{summaryLine}</p>
                        </div>
                      </div>
                      <p className="text-sm text-[#64748b] leading-relaxed mt-3">{meta.tagline}</p>
                    </CardHeader>
                  </div>

                  <CardContent className="flex flex-col gap-3 pt-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 pt-3 border-t border-[#E2E8F0]">
                      {meta.supportsAI && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 min-h-[44px] px-2 sm:px-3.5 text-xs gap-1.5"
                          onClick={() => onOpenCreate(gameId, 'ai')}
                        >
                          <Bot
                            className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"
                            style={{ color: brand.palette.primary }}
                          />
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

      {/* Brand Identity Showcase Footer Link */}
      <footer className="flex flex-col gap-3 rounded-2xl border border-[#1E293B] bg-[#0F172A] p-5 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo variant="primary" size={38} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">
              Hệ Thống Nhận Diện Fast Games &amp; 19 Trò Chơi
            </p>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              19 biểu tượng ô gạch 8 sắc độ độc bản, bảng màu phẳng chuẩn hóa và tệp tải SVG chính thức.
            </p>
          </div>
        </div>

        {onOpenBrand && (
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenBrand}
            className="min-h-[42px] shrink-0 bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <Palette className="h-4 w-4 text-[#F59E0B]" />
            <span>Xem Bộ Nhận Diện</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}
      </footer>
    </main>
  );
}
