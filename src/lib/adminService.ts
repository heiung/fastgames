import type { GameType, PlayMode } from '@shared/types';
import { isSupabaseConfigured, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabase } from './supabase';

export type PresenceStatus = 'LOBBY' | 'WAITING' | 'PLAYING';

export type SystemEventType =
  | 'ROOM_CREATED'
  | 'ROOM_JOINED'
  | 'ROOM_LEFT'
  | 'GAME_STARTED'
  | 'GAME_FINISHED'
  | 'VOICE_JOINED'
  | 'VOICE_LEFT'
  | 'AUTH_LOGIN'
  | 'AUTH_SIGNUP'
  | 'SYSTEM_ERROR'
  | 'ADMIN_ACTION';

export interface AdminKpis {
  onlinePlayers: number;
  inLobbyPlayers: number;
  inRoomPlayers: number;
  activeRooms: number;
  inVoicePlayers: number;
  authenticatedOnline: number;
  anonymousOnline: number;
  registeredUsersTotal: number;
  savedMatchesTotal: number;
  logs24hTotal: number;
}

export interface GameLiveStats {
  activePlayers: number;
  activeRooms: number;
}

export interface ActiveSessionRow {
  session_id: string;
  user_id: string | null;
  player_name: string;
  is_authenticated: boolean;
  status: PresenceStatus;
  room_id: string | null;
  game_type: GameType | null;
  room_mode: PlayMode | null;
  room_player_count: number;
  in_voice: boolean;
  device: 'Desktop' | 'Mobile';
  last_seen_at: string;
}

export interface SystemLogRow {
  id: number;
  event_type: SystemEventType | string;
  level: 'info' | 'warn' | 'error';
  actor_session_id: string | null;
  actor_user_id: string | null;
  actor_name: string;
  room_id: string | null;
  game_type: GameType | null;
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminDashboardData {
  generatedAt: string;
  kpis: AdminKpis;
  byGame: Record<GameType, GameLiveStats>;
  activeSessions: ActiveSessionRow[];
  recentLogs: SystemLogRow[];
}

export function detectDeviceType(): 'Desktop' | 'Mobile' {
  if (typeof window === 'undefined') return 'Desktop';
  return window.innerWidth < 768 ? 'Mobile' : 'Desktop';
}

export interface PresencePayload {
  sessionId: string;
  playerName: string;
  status: PresenceStatus;
  roomId?: string | null;
  gameType?: GameType | null;
  roomMode?: PlayMode | null;
  roomPlayerCount?: number;
  inVoice?: boolean;
  device?: 'Desktop' | 'Mobile';
}

export async function reportPresence(payload: PresencePayload): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  if (!payload.sessionId || payload.sessionId.trim().length < 4) return;
  try {
    await supabase.rpc('upsert_presence', {
      p_session_id: payload.sessionId,
      p_player_name: payload.playerName || 'Khách',
      p_status: payload.status,
      p_room_id: payload.roomId ?? null,
      p_game_type: payload.gameType ?? null,
      p_room_mode: payload.roomMode ?? null,
      p_room_player_count: payload.roomPlayerCount ?? 0,
      p_in_voice: Boolean(payload.inVoice),
      p_device: payload.device ?? detectDeviceType(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export function removePresenceKeepalive(sessionId: string): void {
  if (!isSupabaseConfigured || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return;
  if (!sessionId || sessionId.trim().length < 4 || typeof fetch === 'undefined') return;
  try {
    void fetch(`${SUPABASE_URL}/rest/v1/rpc/remove_presence`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ p_session_id: sessionId }),
    }).catch(() => {});
  } catch {
    // Ignore unload failures
  }
}

export async function removePresence(sessionId: string): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  if (!sessionId || sessionId.trim().length < 4) return;
  try {
    await supabase.rpc('remove_presence', { p_session_id: sessionId });
  } catch {
    // Non-blocking telemetry
  }
}

export interface LogEventPayload {
  eventType: SystemEventType;
  actorSessionId?: string | null;
  actorName: string;
  message: string;
  level?: 'info' | 'warn' | 'error';
  roomId?: string | null;
  gameType?: GameType | null;
  metadata?: Record<string, unknown>;
}

export async function logSystemEvent(payload: LogEventPayload): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  try {
    await supabase.rpc('log_system_event', {
      p_event_type: payload.eventType,
      p_actor_session_id: payload.actorSessionId ?? null,
      p_actor_name: payload.actorName || 'Khách',
      p_message: payload.message,
      p_level: payload.level ?? 'info',
      p_room_id: payload.roomId ?? null,
      p_game_type: payload.gameType ?? null,
      p_metadata: payload.metadata ?? {},
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function fetchAdminDashboardData(
  logLimit = 150
): Promise<{ data: AdminDashboardData | null; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { data: null, error: 'Chưa cấu hình cơ sở dữ liệu.' };
  }
  const { data, error } = await supabase.rpc('get_admin_dashboard_data', {
    p_log_limit: logLimit,
  });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data as AdminDashboardData) ?? null };
}

export async function clearAdminLogs(): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isSupabaseConfigured) {
    return { ok: false, error: 'Chưa cấu hình cơ sở dữ liệu.' };
  }
  const { error } = await supabase.rpc('admin_clear_logs');
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
