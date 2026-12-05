import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Clock,
  DoorOpen,
  Mic,
  Monitor,
  Pause,
  Play,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { ALL_GAME_TYPES, GAME_CATALOG, type GameType } from '@shared/types';
import { GameLogo } from './GameLogo';
import {
  clearAdminLogs,
  fetchAdminDashboardData,
  type ActiveSessionRow,
  type AdminDashboardData,
  type SystemLogRow,
} from '@/lib/adminService';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';

interface AdminDashboardProps {
  adminEmail: string | null;
  onBackToLobby: () => void;
}

const GAME_ORDER: GameType[] = ALL_GAME_TYPES;

type LogCategory = 'all' | 'match' | 'auth' | 'voice' | 'system';

const EVENT_LABELS: Record<string, { label: string; pillClass: string; category: LogCategory }> = {
  ROOM_CREATED: {
    label: 'Tạo phòng',
    pillClass: 'bg-red-50 text-[#DC2626] border-red-200',
    category: 'match',
  },
  ROOM_JOINED: {
    label: 'Vào phòng',
    pillClass: 'bg-blue-50 text-blue-700 border-blue-200',
    category: 'match',
  },
  ROOM_LEFT: {
    label: 'Rời phòng',
    pillClass: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    category: 'match',
  },
  GAME_STARTED: {
    label: 'Bắt đầu ván',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    category: 'match',
  },
  GAME_FINISHED: {
    label: 'Kết thúc ván',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
    category: 'match',
  },
  VOICE_JOINED: {
    label: 'Bật Voice',
    pillClass: 'bg-violet-50 text-violet-700 border-violet-200',
    category: 'voice',
  },
  VOICE_LEFT: {
    label: 'Tắt Voice',
    pillClass: 'bg-neutral-100 text-neutral-600 border-neutral-200',
    category: 'voice',
  },
  AUTH_LOGIN: {
    label: 'Đăng nhập',
    pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
    category: 'auth',
  },
  AUTH_SIGNUP: {
    label: 'Đăng ký',
    pillClass: 'bg-teal-50 text-teal-700 border-teal-200',
    category: 'auth',
  },
  SYSTEM_ERROR: {
    label: 'Lỗi hệ thống',
    pillClass: 'bg-red-100 text-[#991B1B] border-red-300',
    category: 'system',
  },
  ADMIN_ACTION: {
    label: 'Quản trị',
    pillClass: 'bg-rose-50 text-[#B91C1C] border-rose-200',
    category: 'system',
  },
};

function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const day = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  });
  return `${time} · ${day}`;
}

function formatSecondsAgo(iso: string): string {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 5) return 'Vừa xong';
  if (diff < 60) return `${diff} giây trước`;
  return `${Math.floor(diff / 60)} phút trước`;
}

function renderStatusBadge(status: ActiveSessionRow['status']) {
  if (status === 'PLAYING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Đang chơi
      </span>
    );
  }
  if (status === 'WAITING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Phòng chờ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-0.5 text-xs font-semibold text-[#525252]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#A3A3A3]" />
      Ở sảnh
    </span>
  );
}

export function AdminDashboard({ adminEmail, onBackToLobby }: AdminDashboardProps) {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [sessionFilter, setSessionFilter] = useState<'all' | 'lobby' | GameType>('all');
  const [sessionSearch, setSessionSearch] = useState('');

  const [logCategory, setLogCategory] = useState<LogCategory>('all');
  const [logSearch, setLogSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const loadData = useCallback(async (isBackground = false) => {
    if (isBackground) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    const res = await fetchAdminDashboardData(150);
    if (res.error) {
      setError(res.error);
    } else if (res.data) {
      setError(null);
      setData(res.data);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void loadData(true);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, loadData]);

  const handleClearLogs = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setClearing(true);
    const res = await clearAdminLogs();
    setClearing(false);
    setConfirmClear(false);
    if (!res.ok) {
      setError(res.error ?? 'Không thể xóa nhật ký hệ thống.');
      return;
    }
    await loadData(true);
  };

  const filteredSessions = useMemo(() => {
    const list = data?.activeSessions ?? [];
    const q = sessionSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (sessionFilter === 'lobby' && s.status !== 'LOBBY') return false;
      if (sessionFilter !== 'all' && sessionFilter !== 'lobby' && s.game_type !== sessionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.player_name.toLowerCase().includes(q) ||
        (s.room_id?.toLowerCase().includes(q) ?? false) ||
        (s.game_type ? GAME_CATALOG[s.game_type].name.toLowerCase().includes(q) : false)
      );
    });
  }, [data, sessionFilter, sessionSearch]);

  const filteredLogs = useMemo(() => {
    const list: SystemLogRow[] = data?.recentLogs ?? [];
    const q = logSearch.trim().toLowerCase();
    return list.filter((l) => {
      const info = EVENT_LABELS[l.event_type];
      if (logCategory !== 'all' && info?.category !== logCategory) return false;
      if (!q) return true;
      return (
        l.actor_name.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q) ||
        l.event_type.toLowerCase().includes(q) ||
        (l.room_id?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data, logCategory, logSearch]);

  const kpis = data?.kpis;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Admin Top Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E5E5E5] bg-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2]">
            <Shield className="h-5 w-5 text-[#DC2626]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#171717]">
                Bảng điều khiển Quản trị
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
                ADMIN
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#737373] truncate">
              {adminEmail ? `Tài khoản: ${adminEmail}` : 'Giám sát trực tiếp hệ thống Fast Games'}
              {data?.generatedAt ? ` · Cập nhật lúc ${formatTimeShort(data.generatedAt)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={autoRefresh ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setAutoRefresh((v) => !v)}
            className="min-h-[38px]"
          >
            {autoRefresh ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#DC2626]" />
                <span>Tự động 6s</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#737373]" />
                <span>Đang tạm dừng</span>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData(true)}
            disabled={refreshing}
            className="min-h-[38px]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#DC2626]' : ''}`} />
            <span>Làm mới</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onBackToLobby}
            className="min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay về Sảnh</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4" aria-label="Thông số hệ thống">
        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#737373]">
                Đang trực tuyến
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626]">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#171717] tabular-nums">
              {loading && !kpis ? '—' : kpis?.onlinePlayers ?? 0}
            </div>
            <p className="text-xs text-[#737373]">
              {kpis?.inRoomPlayers ?? 0} trong phòng · {kpis?.inLobbyPlayers ?? 0} ở sảnh
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#737373]">
                Phòng đang mở
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <DoorOpen className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#171717] tabular-nums">
              {loading && !kpis ? '—' : kpis?.activeRooms ?? 0}
            </div>
            <p className="text-xs text-[#737373]">
              {kpis?.inVoicePlayers ?? 0} người đang mở Voice
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#737373]">
                Tài khoản đăng ký
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#171717] tabular-nums">
              {loading && !kpis ? '—' : kpis?.registeredUsersTotal ?? 0}
            </div>
            <p className="text-xs text-[#737373]">
              {kpis?.authenticatedOnline ?? 0} tài khoản · {kpis?.anonymousOnline ?? 0} ẩn danh
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#737373]">
                Sự kiện 24h
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#171717] tabular-nums">
              {loading && !kpis ? '—' : kpis?.logs24hTotal ?? 0}
            </div>
            <p className="text-xs text-[#737373]">
              {kpis?.savedMatchesTotal ?? 0} trận đấu đã lưu
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Per-Game Live Breakdown */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base sm:text-lg">Người chơi theo từng trò chơi</CardTitle>
              <p className="mt-0.5 text-xs text-[#737373]">
                Nhấn vào một trò chơi để lọc danh sách người đang chơi bên dưới.
              </p>
            </div>
            {sessionFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSessionFilter('all')}
                className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
              >
                Bỏ lọc
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {GAME_ORDER.map((gameId) => {
              const meta = GAME_CATALOG[gameId];
              const stats = data?.byGame?.[gameId] ?? { activePlayers: 0, activeRooms: 0 };
              const isSelected = sessionFilter === gameId;

              return (
                <button
                  key={gameId}
                  type="button"
                  onClick={() =>
                    setSessionFilter((prev) => (prev === gameId ? 'all' : gameId))
                  }
                  className={`flex flex-col gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#DC2626] bg-[#FEF2F2]/60 ring-1 ring-[#DC2626]'
                      : 'border-[#E5E5E5] bg-[#FAFAFA] hover:border-[#D4D4D4] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <GameLogo
                        gameType={gameId}
                        size={42}
                        decorative
                        className="h-[42px] w-[42px] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#171717]">
                          {meta.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737373]">
                          <span className="font-mono-code font-semibold text-[#525252]">
                            {meta.roomPrefix}
                          </span>
                          <span>·</span>
                          <span>{stats.activeRooms} phòng</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-xl font-extrabold text-[#171717] tabular-nums">
                        {stats.activePlayers}
                      </div>
                      <div className="text-[11px] text-[#737373]">người</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Tabs: Active Players & System Logs */}
      <Tabs defaultValue="players" className="w-full">
        <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2">
          <TabsTrigger value="players" className="gap-1.5 sm:gap-2 px-2 sm:px-3">
            <Users className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Trực tuyến ({data?.activeSessions.length ?? 0})</span>
            <span className="hidden sm:inline">
              Người chơi trực tuyến ({data?.activeSessions.length ?? 0})
            </span>
          </TabsTrigger>
          <TabsTrigger value="logs" className="gap-1.5 sm:gap-2 px-2 sm:px-3">
            <Activity className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Nhật ký ({data?.recentLogs.length ?? 0})</span>
            <span className="hidden sm:inline">
              Nhật ký hệ thống ({data?.recentLogs.length ?? 0})
            </span>
          </TabsTrigger>
        </TabsList>

        {/* Active Players Tab */}
        <TabsContent value="players" className="mt-4">
          <Card>
            <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSessionFilter('all')}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      sessionFilter === 'all'
                        ? 'bg-[#DC2626] text-white'
                        : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    Tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionFilter('lobby')}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      sessionFilter === 'lobby'
                        ? 'bg-[#DC2626] text-white'
                        : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    Ở sảnh
                  </button>
                  {GAME_ORDER.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSessionFilter(g)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        sessionFilter === g
                          ? 'bg-[#DC2626] text-white'
                          : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <GameLogo
                        gameType={g}
                        variant={sessionFilter === g ? 'monochrome' : 'badge'}
                        size={16}
                        decorative
                        className="h-4 w-4 shrink-0"
                      />
                      <span>{GAME_CATALOG[g].roomPrefix}</span>
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                  <Input
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    placeholder="Tìm tên người chơi, mã phòng..."
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </div>

              {filteredSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] py-10 px-4 text-center text-sm text-[#737373]">
                  Không có người chơi nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E5E5E5]">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-xs font-semibold uppercase tracking-wider text-[#737373]">
                        <tr>
                          <th className="px-4 py-3">Người chơi</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3">Trò chơi</th>
                          <th className="px-4 py-3">Mã phòng</th>
                          <th className="px-4 py-3">Chế độ &amp; Voice</th>
                          <th className="px-4 py-3">Thiết bị</th>
                          <th className="px-4 py-3 text-right">Hoạt động</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] bg-white">
                        {filteredSessions.map((s) => (
                          <tr key={s.session_id} className="hover:bg-[#FAFAFA]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#171717]">{s.player_name}</span>
                                {s.is_authenticated ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
                                    <UserCheck className="h-3 w-3" />
                                    Tài khoản
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-[#737373]">
                                    <UserX className="h-3 w-3" />
                                    Ẩn danh
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">{renderStatusBadge(s.status)}</td>
                            <td className="px-4 py-3">
                              {s.game_type ? (
                                <div className="flex items-center gap-2">
                                  <GameLogo
                                    gameType={s.game_type}
                                    size={20}
                                    decorative
                                    className="h-5 w-5 shrink-0"
                                  />
                                  <span className="font-medium text-[#171717]">
                                    {GAME_CATALOG[s.game_type].name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#A3A3A3]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {s.room_id ? (
                                <span className="font-mono-code rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold text-[#DC2626]">
                                  {s.room_id}
                                </span>
                              ) : (
                                <span className="text-xs text-[#A3A3A3]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 text-xs text-[#525252]">
                                {s.room_mode ? (
                                  <span>
                                    {s.room_mode === 'ai' ? 'Đấu AI' : 'Bạn bè'} ({s.room_player_count})
                                  </span>
                                ) : (
                                  <span className="text-[#A3A3A3]">—</span>
                                )}
                                {s.in_voice && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                                    <Mic className="h-3 w-3" />
                                    Voice
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#525252]">
                              <span className="inline-flex items-center gap-1.5">
                                {s.device === 'Mobile' ? (
                                  <Smartphone className="h-3.5 w-3.5 text-[#737373]" />
                                ) : (
                                  <Monitor className="h-3.5 w-3.5 text-[#737373]" />
                                )}
                                {s.device}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-xs text-[#737373] whitespace-nowrap">
                              {formatSecondsAgo(s.last_seen_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="flex flex-col gap-3 md:hidden">
                    {filteredSessions.map((s) => (
                      <div
                        key={s.session_id}
                        className="flex flex-col gap-2.5 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#171717]">
                              {s.player_name}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {s.is_authenticated ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
                                  Tài khoản
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-neutral-200/70 px-1.5 py-0.5 text-[11px] font-medium text-[#525252]">
                                  Ẩn danh
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#737373]">
                                {s.device === 'Mobile' ? (
                                  <Smartphone className="h-3 w-3" />
                                ) : (
                                  <Monitor className="h-3 w-3" />
                                )}
                                {s.device}
                              </span>
                            </div>
                          </div>
                          {renderStatusBadge(s.status)}
                        </div>

                        {s.game_type && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] pt-2.5 text-xs">
                            <div className="flex items-center gap-1.5 font-medium text-[#171717]">
                              <GameLogo
                                gameType={s.game_type}
                                size={18}
                                decorative
                                className="h-[18px] w-[18px] shrink-0"
                              />
                              <span>{GAME_CATALOG[s.game_type].name}</span>
                            </div>
                            {s.room_id && (
                              <span className="font-mono-code rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-bold text-[#DC2626]">
                                {s.room_id}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#737373]">
                          <div className="flex items-center gap-2">
                            {s.room_mode && (
                              <span>
                                {s.room_mode === 'ai' ? 'Đấu AI' : 'Bạn bè'} ({s.room_player_count} người)
                              </span>
                            )}
                            {s.in_voice && (
                              <span className="inline-flex items-center gap-1 font-semibold text-violet-700">
                                <Mic className="h-3 w-3" /> Voice
                              </span>
                            )}
                          </div>
                          <span>{formatSecondsAgo(s.last_seen_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* System Logs Tab */}
        <TabsContent value="logs" className="mt-4">
          <Card>
            <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'Tất cả'],
                      ['match', 'Phòng & Ván đấu'],
                      ['auth', 'Tài khoản'],
                      ['voice', 'Voice'],
                      ['system', 'Hệ thống'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLogCategory(key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        logCategory === key
                          ? 'bg-[#DC2626] text-white'
                          : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#FAFAFA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-64 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]" />
                    <Input
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Lọc log theo tên, mã phòng..."
                      className="pl-9 h-9 text-sm"
                    />
                  </div>

                  {confirmClear ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={clearing}
                        onClick={() => void handleClearLogs()}
                        className="min-h-[36px]"
                      >
                        {clearing ? 'Đang xóa...' : 'Xác nhận xóa'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmClear(false)}
                        className="min-h-[36px]"
                      >
                        Hủy
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleClearLogs()}
                      className="min-h-[36px]"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                      <span>Xóa log</span>
                    </Button>
                  )}
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-[#FAFAFA] py-10 px-4 text-center text-sm text-[#737373]">
                  Chưa có bản ghi nhật ký nào khớp bộ lọc.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-[#E5E5E5] rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
                  {filteredLogs.map((log) => {
                    const info = EVENT_LABELS[log.event_type] ?? {
                      label: log.event_type,
                      pillClass: 'bg-neutral-100 text-neutral-700 border-neutral-200',
                      category: 'system',
                    };
                    return (
                      <div
                        key={log.id}
                        className="flex flex-col gap-2 px-4 py-3 hover:bg-[#FAFAFA] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${info.pillClass}`}
                            >
                              {info.label}
                            </span>
                            <span className="text-sm font-bold text-[#171717]">
                              {log.actor_name}
                            </span>
                            {log.game_type && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-[#525252]">
                                <GameLogo
                                  gameType={log.game_type}
                                  size={16}
                                  decorative
                                  className="h-4 w-4 shrink-0"
                                />
                                {GAME_CATALOG[log.game_type].name}
                              </span>
                            )}
                            {log.room_id && (
                              <span className="font-mono-code rounded-md border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
                                {log.room_id}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#525252] break-words">
                            {log.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-[#737373] shrink-0 whitespace-nowrap">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{formatDateTime(log.created_at)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
