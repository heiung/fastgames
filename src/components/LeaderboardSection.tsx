import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { History, LogIn, Medal, RefreshCw, Trophy } from 'lucide-react';
import { ALL_GAME_TYPES, GAME_CATALOG, type GameType } from '@shared/types';
import {
  fetchLeaderboard,
  fetchRecentMatches,
  type LeaderboardRow,
  type MatchHistoryRow,
} from '@/lib/statsService';
import { Card, CardContent, CardHeader } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { GameLogo } from './GameLogo';

const FILTER_OPTIONS: { id: GameType | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  ...ALL_GAME_TYPES.map((id) => ({
    id,
    label: GAME_CATALOG[id].name,
  })),
];

interface LeaderboardSectionProps {
  authUser: User | null;
  onRequestLogin: () => void;
}

export function LeaderboardSection({ authUser, onRequestLogin }: LeaderboardSectionProps) {
  const [gameFilter, setGameFilter] = useState<GameType | 'all'>('all');
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [matches, setMatches] = useState<MatchHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [lbRes, matchRes] = await Promise.all([
      fetchLeaderboard(gameFilter, 20),
      authUser
        ? fetchRecentMatches(authUser.id, gameFilter, 20)
        : Promise.resolve({ rows: [] as MatchHistoryRow[], error: undefined as string | undefined }),
    ]);
    setLoading(false);
    if (lbRes.error || matchRes.error) {
      setError(lbRes.error || matchRes.error || 'Không tải được dữ liệu.');
    }
    setLeaders(lbRes.rows);
    setMatches(matchRes.rows);
  }, [authUser, gameFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-bold text-[#171717] flex items-center gap-2.5">
          <Trophy className="h-5 w-5 text-[#DC2626]" />
          Bảng Xếp Hạng
        </h2>

        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </Button>
      </div>

      {/* Game filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setGameFilter(opt.id)}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer ${
              gameFilter === opt.id
                ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-sm'
                : 'border-[#E5E5E5] bg-white text-[#737373] hover:bg-[#FEF2F2] hover:text-[#DC2626] hover:border-[#FECACA]'
            }`}
          >
            {opt.id !== 'all' && (
              <GameLogo
                gameType={opt.id}
                variant={gameFilter === opt.id ? 'monochrome' : 'badge'}
                size={18}
                decorative
                className="h-[18px] w-[18px] shrink-0"
              />
            )}
            <span>{opt.label}</span>
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <Tabs defaultValue="leaderboard" className="w-full">
          <CardHeader className="border-b border-[#E5E5E5] bg-[#FAFAFA] pb-4">
            <TabsList>
              <TabsTrigger value="leaderboard">
                <Medal className="h-3.5 w-3.5" />
                Xếp hạng ({leaders.length})
              </TabsTrigger>
              <TabsTrigger value="history">
                <History className="h-3.5 w-3.5" />
                {authUser ? `Lịch sử (${matches.length})` : 'Lịch sử chơi'}
              </TabsTrigger>
            </TabsList>
          </CardHeader>

          <CardContent className="p-4 sm:p-5">
            {error && (
              <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <TabsContent value="leaderboard">
              {leaders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5E5E5] p-6 text-center text-sm text-[#737373]">
                  {loading
                    ? 'Đang tải bảng xếp hạng...'
                    : 'Chưa có trận đấu nào được ghi nhận ở mục này.'}
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div key={`m-${gameFilter}`} className="flex flex-col gap-2.5 sm:hidden">
                    {leaders.map((row, idx) => {
                      const rankCls =
                        idx === 0
                          ? 'bg-amber-100 text-amber-800 border border-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                          : idx === 1
                          ? 'bg-slate-100 text-slate-700 border border-slate-300'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-800 border border-orange-300'
                          : 'text-[#737373]';
                      const delayCls = idx < 6 ? `fg-delay-${idx + 1}` : '';
                      return (
                        <div
                          key={`m-${row.player_key}-${row.game_type}`}
                          className={`flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-3 animate-fg-fade-up ${delayCls}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-code text-xs font-bold shrink-0 ${rankCls}`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-[#171717] truncate">
                                {row.display_name}
                              </p>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737373] truncate">
                                {GAME_CATALOG[row.game_type] && (
                                  <GameLogo
                                    gameType={row.game_type}
                                    size={18}
                                    decorative
                                    className="h-[18px] w-[18px] shrink-0"
                                  />
                                )}
                                <span className="truncate">
                                  {GAME_CATALOG[row.game_type]?.name ?? row.game_type} ·{' '}
                                  <span className="text-emerald-600 font-semibold">{row.wins}T</span>/
                                  <span className="text-[#DC2626] font-semibold">{row.losses}B</span>/
                                  <span>{row.draws}H</span>
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-code font-extrabold text-sm text-[#DC2626] shrink-0">
                            {row.elo}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E5E5E5] text-xs uppercase tracking-wider text-[#737373]">
                          <th className="py-2.5 pr-3">#</th>
                          <th className="py-2.5 pr-3">Người chơi</th>
                          <th className="py-2.5 pr-3">Trò chơi</th>
                          <th className="py-2.5 pr-3 text-right">Elo</th>
                          <th className="py-2.5 pr-3 text-right">Thắng / Thua / Hòa</th>
                          <th className="py-2.5 text-right">Số ván</th>
                        </tr>
                      </thead>
                      <tbody key={`d-${gameFilter}`} className="divide-y divide-[#E5E5E5]">
                        {leaders.map((row, idx) => {
                          const rankCls =
                            idx === 0
                              ? 'bg-amber-100 text-amber-800 border border-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.35)]'
                              : idx === 1
                              ? 'bg-slate-100 text-slate-700 border border-slate-300'
                              : idx === 2
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'text-[#737373]';
                          const delayCls = idx < 6 ? `fg-delay-${idx + 1}` : '';
                          return (
                            <tr
                              key={`${row.player_key}-${row.game_type}`}
                              className={`hover:bg-[#FEF2F2] transition-colors duration-150 animate-fg-fade-up ${delayCls}`}
                            >
                              <td className="py-3 pr-3 font-mono-code font-bold">
                                <span
                                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${rankCls}`}
                                >
                                  {idx + 1}
                                </span>
                              </td>
                              <td className="py-3 pr-3 font-semibold text-[#171717]">
                                {row.display_name}
                              </td>
                              <td className="py-3 pr-3 text-xs text-[#737373]">
                                <div className="inline-flex items-center gap-2">
                                  {GAME_CATALOG[row.game_type] && (
                                    <GameLogo
                                      gameType={row.game_type}
                                      size={20}
                                      decorative
                                      className="h-5 w-5 shrink-0"
                                    />
                                  )}
                                  <span className="font-medium text-[#171717]">
                                    {GAME_CATALOG[row.game_type]?.name ?? row.game_type}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 pr-3 text-right font-mono-code font-extrabold text-[#DC2626]">
                                {row.elo}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono-code text-xs text-[#737373]">
                                <span className="text-emerald-600 font-semibold">{row.wins}</span> /{' '}
                                <span className="text-[#DC2626] font-semibold">{row.losses}</span> /{' '}
                                <span>{row.draws}</span>
                              </td>
                              <td className="py-3 text-right font-mono-code text-[#171717]">
                                {row.games_played}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </TabsContent>

            <TabsContent value="history">
              {!authUser ? (
                <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] p-6 flex flex-col items-center gap-3 text-center">
                  <p className="text-sm text-[#737373] max-w-md">
                    Bạn đang chơi với tư cách ẩn danh (Anonymous). Đăng nhập tài khoản để tự động lưu và xem lại lịch sử chơi của bạn.
                  </p>
                  <Button variant="primary" size="sm" onClick={onRequestLogin}>
                    <LogIn className="h-4 w-4" />
                    Đăng nhập để lưu lịch sử
                  </Button>
                </div>
              ) : matches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5E5E5] p-6 text-center text-sm text-[#737373]">
                  {loading
                    ? 'Đang tải lịch sử trận đấu...'
                    : 'Chưa có lịch sử trận đấu nào ở mục này.'}
                </div>
              ) : (
                <div key={`h-${gameFilter}`} className="flex flex-col gap-3">
                  {matches.map((m, idx) => (
                    <div
                      key={m.id}
                      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 hover:border-[#FECACA] transition-colors animate-fg-fade-up ${idx < 6 ? `fg-delay-${idx + 1}` : ''}`}
                    >
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                            {GAME_CATALOG[m.game_type] && (
                              <GameLogo
                                gameType={m.game_type}
                                size={20}
                                decorative
                                className="h-5 w-5 shrink-0"
                              />
                            )}
                            <span>{GAME_CATALOG[m.game_type]?.name ?? m.game_type}</span>
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              m.outcome === 'win'
                                ? 'text-emerald-600'
                                : m.outcome === 'draw'
                                ? 'text-[#737373]'
                                : 'text-[#DC2626]'
                            }`}
                          >
                            {m.outcome === 'win' ? 'Thắng' : m.outcome === 'draw' ? 'Hòa' : 'Thua'}
                          </span>
                          <span className="font-mono-code text-xs font-bold text-[#DC2626]">
                            {m.room_id}
                          </span>
                          <span className="text-xs text-[#737373]">
                            · {m.mode === 'ai' ? 'Đấu Máy' : 'Bạn bè'}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#171717]">{m.summary}</p>
                        <p className="text-xs text-[#737373]">
                          {(m.participants ?? []).map((p) => p.name).join(', ')}
                        </p>
                      </div>
                      <span className="text-xs text-[#737373] shrink-0 font-mono-code">
                        {new Date(m.created_at).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>
    </section>
  );
}
