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
    pillClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    category: 'match',
  },
  ROOM_JOINED: {
    label: 'Vào phòng',
    pillClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    category: 'match',
  },
  ROOM_LEFT: {
    label: 'Rời phòng',
    pillClass: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
    category: 'match',
  },
  GAME_STARTED: {
    label: 'Bắt đầu ván',
    pillClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
    category: 'match',
  },
  GAME_FINISHED: {
    label: 'Kết thúc ván',
    pillClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    category: 'match',
  },
  VOICE_JOINED: {
    label: 'Bật Voice',
    pillClass: 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]',
    category: 'voice',
  },
  VOICE_LEFT: {
    label: 'Tắt Voice',
    pillClass: 'bg-[#F1F5F9] text-[#64748b] border-[#E2E8F0]',
    category: 'voice',
  },
  AUTH_LOGIN: {
    label: 'Đăng nhập',
    pillClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    category: 'auth',
  },
  AUTH_SIGNUP: {
    label: 'Đăng ký',
    pillClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
    category: 'auth',
  },
  SYSTEM_ERROR: {
    label: 'Lỗi hệ thống',
    pillClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    category: 'system',
  },
  ADMIN_ACTION: {
    label: 'Quản trị',
    pillClass: 'bg-[#0F172A] text-white border-[#0F172A]',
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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
        Đang chơi
      </span>
    );
  }
  if (status === 'WAITING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
        Phòng chờ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#475569]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#94A3B8]" />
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
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2]">
            <Shield className="h-5 w-5 text-[#DC2626]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0f172a]">
                Bảng điều khiển Quản trị
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[11px] font-bold text-[#DC2626]">
                ADMIN
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#64748b] truncate">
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
                <Play className="h-3.5 w-3.5 text-[#64748b]" />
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
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Đang trực tuyến
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#DC2626]">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] tabular-nums">
              {loading && !kpis ? '—' : kpis?.onlinePlayers ?? 0}
            </div>
            <p className="text-xs text-[#64748b]">
              {kpis?.inRoomPlayers ?? 0} trong phòng · {kpis?.inLobbyPlayers ?? 0} ở sảnh
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Phòng đang mở
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0D9488]">
                <DoorOpen className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] tabular-nums">
              {loading && !kpis ? '—' : kpis?.activeRooms ?? 0}
            </div>
            <p className="text-xs text-[#64748b]">
              {kpis?.inVoicePlayers ?? 0} người đang mở Voice
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Tài khoản đăng ký
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] tabular-nums">
              {loading && !kpis ? '—' : kpis?.registeredUsersTotal ?? 0}
            </div>
            <p className="text-xs text-[#64748b]">
              {kpis?.authenticatedOnline ?? 0} tài khoản · {kpis?.anonymousOnline ?? 0} ẩn danh
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                Sự kiện 24h
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706]">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] tabular-nums">
              {loading && !kpis ? '—' : kpis?.logs24hTotal ?? 0}
            </div>
            <p className="text-xs text-[#64748b]">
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
              <p className="mt-0.5 text-xs text-[#64748b]">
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
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] hover:bg-white'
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
                        <div className="truncate text-sm font-bold text-[#0f172a]">
                          {meta.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748b]">
                          <span className="font-mono-code font-semibold text-[#475569]">
                            {meta.roomPrefix}
                          </span>
                          <span>·</span>
                          <span>{stats.activeRooms} phòng</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-xl font-extrabold text-[#0f172a] tabular-nums">
                        {stats.activePlayers}
                      </div>
                      <div className="text-[11px] text-[#64748b]">người</div>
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
                        : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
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
                        : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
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
                          : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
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
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
                  <Input
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    placeholder="Tìm tên người chơi, mã phòng..."
                    className="pl-9 h-9 text-sm"
                  />
                </div>
              </div>

              {filteredSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-10 px-4 text-center text-sm text-[#64748b]">
                  Không có người chơi nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E2E8F0]">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748b]">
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
                      <tbody className="divide-y divide-[#E2E8F0] bg-white">
                        {filteredSessions.map((s) => (
                          <tr key={s.session_id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[#0f172a]">{s.player_name}</span>
                                {s.is_authenticated ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                                    <UserCheck className="h-3 w-3" />
                                    Tài khoản
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-[#64748b]">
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
                                  <span className="font-medium text-[#0f172a]">
                                    {GAME_CATALOG[s.game_type].name}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#94A3B8]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {s.room_id ? (
                                <span className="font-mono-code rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-bold text-[#DC2626]">
                                  {s.room_id}
                                </span>
                              ) : (
                                <span className="text-xs text-[#94A3B8]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2 text-xs text-[#475569]">
                                {s.room_mode ? (
                                  <span>
                                    {s.room_mode === 'ai' ? 'Đấu AI' : 'Bạn bè'} ({s.room_player_count})
                                  </span>
                                ) : (
                                  <span className="text-[#94A3B8]">—</span>
                                )}
                                {s.in_voice && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] px-2 py-0.5 text-[11px] font-semibold text-[#5B21B6]">
                                    <Mic className="h-3 w-3" />
                                    Voice
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#475569]">
                              <span className="inline-flex items-center gap-1.5">
                                {s.device === 'Mobile' ? (
                                  <Smartphone className="h-3.5 w-3.5 text-[#64748b]" />
                                ) : (
                                  <Monitor className="h-3.5 w-3.5 text-[#64748b]" />
                                )}
                                {s.device}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-xs text-[#64748b] whitespace-nowrap">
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
                        className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#0f172a]">
                              {s.player_name}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {s.is_authenticated ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                                  Tài khoản
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-neutral-200/70 px-1.5 py-0.5 text-[11px] font-medium text-[#475569]">
                                  Ẩn danh
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748b]">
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
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-xs">
                            <div className="flex items-center gap-1.5 font-medium text-[#0f172a]">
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

                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748b]">
                          <div className="flex items-center gap-2">
                            {s.room_mode && (
                              <span>
                                {s.room_mode === 'ai' ? 'Đấu AI' : 'Bạn bè'} ({s.room_player_count} người)
                              </span>
                            )}
                            {s.in_voice && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#5B21B6]">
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
                          : 'border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-64 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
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
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-10 px-4 text-center text-sm text-[#64748b]">
                  Chưa có bản ghi nhật ký nào khớp bộ lọc.
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                  {filteredLogs.map((log) => {
                    const info = EVENT_LABELS[log.event_type] ?? {
                      label: log.event_type,
                      pillClass: 'bg-neutral-100 text-neutral-700 border-neutral-200',
                      category: 'system',
                    };
                    return (
                      <div
                        key={log.id}
                        className="flex flex-col gap-2 px-4 py-3 hover:bg-[#F8FAFC] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${info.pillClass}`}
                            >
                              {info.label}
                            </span>
                            <span className="text-sm font-bold text-[#0f172a]">
                              {log.actor_name}
                            </span>
                            {log.game_type && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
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
                          <p className="text-xs sm:text-sm text-[#475569] break-words">
                            {log.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-[#64748b] shrink-0 whitespace-nowrap">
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
