import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldAlert, LogIn, ArrowLeft } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  GAME_CATALOG,
  type AIDifficulty,
  type ChatChannel,
  type GameType,
  type GoBoardSize,
  type PlayMode,
  type PublicRoomState,
  type TicTacToeBoardSize,
} from '@shared/types';
import { isValidRoomId, normalizeRoomId } from '@shared/roomId';
import { isFirebaseConfigured } from './lib/firebase';
import { getFirebaseRoomClient } from './lib/firebaseRoomClient';
import { getSocketRoomClient } from './lib/socketRoomClient';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { fetchMyProfile, updateMyProfile } from './lib/statsService';
import {
  logSystemEvent,
  removePresenceKeepalive,
  reportPresence,
} from './lib/adminService';
import { getSavedPlayerName, getTabPlayerId, savePlayerName } from './lib/session';
import { Header } from './components/Header';
import { HomeLobby } from './components/HomeLobby';
import { CreateRoomDialog } from './components/CreateRoomDialog';
import { RoomView } from './components/RoomView';
import { BrandIdentityPage } from './components/BrandIdentityPage';
import { AdminDashboard } from './components/AdminDashboard';
import { Button } from './components/ui/button';
import { Card, CardContent } from './components/ui/card';

function parseViewFromPath(): 'lobby' | 'brand' | 'admin' {
  const clean = window.location.pathname.replace(/\/+$/, '');
  if (clean === '/brand') return 'brand';
  if (clean === '/admin') return 'admin';
  return 'lobby';
}

function parseRoomFromUrl(): string | null {
  const match = window.location.pathname.match(/^\/room\/([A-Za-z0-9-]+)$/);
  if (!match) return null;
  const normalized = normalizeRoomId(match[1]);
  return isValidRoomId(normalized) ? normalized : null;
}

export function App() {
  const [playerName, setPlayerName] = useState(getSavedPlayerName);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [inVoice, setInVoice] = useState(false);
  const myPlayerId = useRef(getTabPlayerId()).current;
  const transport = useRef(isFirebaseConfigured ? getFirebaseRoomClient() : getSocketRoomClient()).current;

  const [connected, setConnected] = useState(() => transport.isConnected());
  const [showOffline, setShowOffline] = useState(false);

  useEffect(() => {
    if (connected) {
      setShowOffline(false);
      return;
    }
    const t = window.setTimeout(() => setShowOffline(true), 2500);
    return () => window.clearTimeout(t);
  }, [connected]);
  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'lobby' | 'brand' | 'admin'>(parseViewFromPath);

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createGameType, setCreateGameType] = useState<GameType | null>(null);
  const [createMode, setCreateMode] = useState<PlayMode>('friends');
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authBanner, setAuthBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const joinRoomById = useCallback(
    async (roomId: string): Promise<string | null> => {
      const res = await transport.joinRoom(normalizeRoomId(roomId), myPlayerId, playerName);
      if (res.ok && res.state) {
        setRoomState(res.state);
        setViewMode('lobby');
        setUrlError(null);
        void logSystemEvent({
          eventType: 'ROOM_JOINED',
          actorSessionId: myPlayerId,
          actorName: playerName,
          roomId: res.state.roomId,
          gameType: res.state.gameType,
          message: `Tham gia phòng ${res.state.roomId} (${GAME_CATALOG[res.state.gameType].name})`,
          metadata: { mode: res.state.mode, playerCount: res.state.seats.length },
        });
        const nextPath = `/room/${res.state.roomId}`;
        if (window.location.pathname !== nextPath) {
          window.history.pushState({}, '', nextPath);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
        return null;
      }
      return res.error ?? 'Không thể tham gia phòng.';
    },
    [myPlayerId, playerName, transport]
  );

  const joinRef = useRef(joinRoomById);
  joinRef.current = joinRoomById;
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = roomState?.roomId ?? null;

  useEffect(() => {
    const unsubConn = transport.onConnectionChange((isConn) => {
      setConnected(isConn);
    });
    const unsubState = transport.onRoomState((state) => {
      setRoomState(state);
    });

    const urlRoomId = parseRoomFromUrl();
    if (urlRoomId && activeRoomIdRef.current !== urlRoomId) {
      joinRef.current(urlRoomId).then((err) => {
        if (err) setUrlError(err);
      });
    }

    const onPopState = () => {
      setViewMode(parseViewFromPath());
      const nextUrlRoom = parseRoomFromUrl();
      if (!nextUrlRoom && activeRoomIdRef.current) {
        const oldId = activeRoomIdRef.current;
        setRoomState(null);
        setInVoice(false);
        transport.leaveRoom(oldId, myPlayerId);
      } else if (nextUrlRoom && activeRoomIdRef.current !== nextUrlRoom) {
        joinRef.current(nextUrlRoom).then((err) => {
          if (err) setUrlError(err);
        });
      }
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      unsubConn();
      unsubState();
      window.removeEventListener('popstate', onPopState);
    };
  }, [myPlayerId, transport]);

  useEffect(() => {
    if (roomState?.roomId) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [roomState?.roomId, roomState?.phase]);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const errDesc =
      hashParams.get('error_description') ?? searchParams.get('error_description');
    if (errDesc) {
      setAuthBanner({
        tone: 'error',
        text: errDesc.replace(/\+/g, ' '),
      });
      window.history.replaceState({}, '', window.location.pathname);
    }

    let pendingConfirmCallback =
      hashParams.has('access_token') ||
      hashParams.get('type') === 'signup' ||
      hashParams.get('type') === 'email' ||
      searchParams.has('code');

    const handleAuthedUser = (u: User | null) => {
      setAuthUser(u);
      if (u) {
        const configuredAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
        const isBootstrapAdmin = Boolean(configuredAdminEmail && u.email?.toLowerCase() === configuredAdminEmail);
        if (isBootstrapAdmin) {
          setIsAdmin(true);
        }
        if (pendingConfirmCallback) {
          pendingConfirmCallback = false;
          setAuthBanner({
            tone: 'success',
            text: 'Xác nhận email thành công! Bạn đã đăng nhập và sẵn sàng lưu lịch sử chơi.',
          });
          if (window.location.hash || window.location.search) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }
        fetchMyProfile(u.id).then((prof) => {
          if (prof?.display_name) {
            setPlayerName(savePlayerName(prof.display_name));
          }
          setIsAdmin(prof?.role === 'admin' || isBootstrapAdmin);
          setAuthReady(true);
        });
      } else {
        setIsAdmin(false);
        setAuthReady(true);
      }
    };

    if (!supabase || !isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      handleAuthedUser(data.session?.user ?? null);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      handleAuthedUser(session?.user ?? null);
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  // Live player presence heartbeat for Admin Dashboard
  useEffect(() => {
    const syncPresence = () => {
      const status = roomState
        ? roomState.phase === 'PLAYING'
          ? 'PLAYING'
          : 'WAITING'
        : 'LOBBY';

      void reportPresence({
        sessionId: myPlayerId,
        playerName,
        status,
        roomId: roomState?.roomId ?? null,
        gameType: roomState?.gameType ?? null,
        roomMode: roomState?.mode ?? null,
        roomPlayerCount: roomState?.seats.length ?? 0,
        inVoice: Boolean(roomState && inVoice),
      });
    };

    const debounce = window.setTimeout(syncPresence, 250);
    const interval = window.setInterval(syncPresence, 25_000);

    return () => {
      window.clearTimeout(debounce);
      window.clearInterval(interval);
    };
  }, [
    myPlayerId,
    playerName,
    authUser?.id,
    roomState?.roomId,
    roomState?.phase,
    roomState?.gameType,
    roomState?.mode,
    roomState?.seats.length,
    inVoice,
  ]);

  useEffect(() => {
    const handleUnload = () => {
      removePresenceKeepalive(myPlayerId);
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [myPlayerId]);

  const handleUpdateName = (nextName: string) => {
    const saved = savePlayerName(nextName);
    setPlayerName(saved);
    if (authUser) {
      updateMyProfile(authUser.id, saved);
    }
    if (roomState?.roomId) {
      transport.joinRoom(roomState.roomId, myPlayerId, saved);
    }
  };

  const handleOpenCreate = (gameType: GameType, mode: PlayMode) => {
    setCreateGameType(gameType);
    setCreateMode(mode);
    setCreateDialogOpen(true);
  };

  const handleCreateRoom = async (payload: {
    gameType: GameType;
    mode: PlayMode;
    customRoomId?: string;
    aiDifficulty: AIDifficulty;
    botCount: number;
    caroBoardSize?: TicTacToeBoardSize;
    goBoardSize?: GoBoardSize;
    autoStart: boolean;
  }): Promise<string | null> => {
    const res = await transport.createRoom({
      playerId: myPlayerId,
      playerName,
      gameType: payload.gameType,
      mode: payload.mode,
      customRoomId: payload.customRoomId,
      settings: {
        aiDifficulty: payload.aiDifficulty,
        botCount: payload.botCount,
        caroBoardSize: payload.caroBoardSize,
        goBoardSize: payload.goBoardSize,
      },
      autoStart: payload.autoStart,
    });

    if (res.ok && res.state) {
      setRoomState(res.state);
      setViewMode('lobby');
      setUrlError(null);
      window.history.pushState({}, '', `/room/${res.state.roomId}`);
      void logSystemEvent({
        eventType: 'ROOM_CREATED',
        actorSessionId: myPlayerId,
        actorName: playerName,
        roomId: res.state.roomId,
        gameType: res.state.gameType,
        message: `Tạo phòng ${res.state.roomId} (${GAME_CATALOG[res.state.gameType].name} · ${
          res.state.mode === 'ai' ? 'Đấu AI' : 'Bạn bè'
        })`,
        metadata: {
          mode: res.state.mode,
          autoStart: payload.autoStart,
          aiDifficulty: payload.aiDifficulty,
        },
      });
      if (res.state.phase === 'PLAYING') {
        void logSystemEvent({
          eventType: 'GAME_STARTED',
          actorSessionId: myPlayerId,
          actorName: playerName,
          roomId: res.state.roomId,
          gameType: res.state.gameType,
          message: `Bắt đầu ván ${GAME_CATALOG[res.state.gameType].name} tại phòng ${res.state.roomId}`,
          metadata: { mode: res.state.mode, playerCount: res.state.seats.length },
        });
      }
      return null;
    }
    return res.error ?? 'Không thể tạo phòng.';
  };

  const handleLeaveRoom = () => {
    const leavingRoom = roomState;
    window.history.pushState({}, '', '/');
    setRoomState(null);
    setInVoice(false);
    setViewMode('lobby');
    setUrlError(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (leavingRoom) {
      transport.leaveRoom(leavingRoom.roomId, myPlayerId);
      void logSystemEvent({
        eventType: 'ROOM_LEFT',
        actorSessionId: myPlayerId,
        actorName: playerName,
        roomId: leavingRoom.roomId,
        gameType: leavingRoom.gameType,
        message: `Rời phòng ${leavingRoom.roomId} (${GAME_CATALOG[leavingRoom.gameType].name})`,
      });
    }
  };

  const handleOpenAdmin = () => {
    if (roomState) {
      const leavingRoom = roomState;
      setRoomState(null);
      setInVoice(false);
      transport.leaveRoom(leavingRoom.roomId, myPlayerId);
      void logSystemEvent({
        eventType: 'ROOM_LEFT',
        actorSessionId: myPlayerId,
        actorName: playerName,
        roomId: leavingRoom.roomId,
        gameType: leavingRoom.gameType,
        message: `Rời phòng ${leavingRoom.roomId} để mở trang Quản trị`,
      });
    }
    setViewMode('admin');
    setUrlError(null);
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const wrap = async (fn: Promise<{ ok: boolean; error?: string }>): Promise<string | null> => {
    const res = await fn;
    return res.ok ? null : res.error ?? 'Thao tác thất bại.';
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col">
      <Header
        playerName={playerName}
        onUpdateName={handleUpdateName}
        authUser={authUser}
        isAdmin={isAdmin}
        isAdminPage={!roomState && viewMode === 'admin'}
        onOpenAdmin={handleOpenAdmin}
        connected={connected || !showOffline}
        authDialogOpen={authDialogOpen}
        onAuthDialogOpenChange={setAuthDialogOpen}
        onGoHome={() => {
          if (roomState) handleLeaveRoom();
          else {
            setViewMode('lobby');
            setUrlError(null);
            window.history.pushState({}, '', '/');
          }
        }}
      />

      {authBanner && (
        <div className="mx-auto mt-4 w-full max-w-4xl px-4">
          <div
            className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              authBanner.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            <span>{authBanner.text}</span>
            <button
              type="button"
              onClick={() => setAuthBanner(null)}
              className="min-h-[44px] px-3 text-xs font-bold underline cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {urlError && !roomState && (
        <div className="mx-auto mt-4 w-full max-w-4xl px-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
            <span>{urlError}</span>
            <button
              type="button"
              onClick={() => {
                setUrlError(null);
                window.history.pushState({}, '', '/');
              }}
              className="min-h-[44px] px-3 text-xs font-bold underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 w-full min-w-0">
        {roomState ? (
          <RoomView
            room={roomState}
            transport={transport}
            myPlayerId={myPlayerId}
            myPlayerName={playerName}
            authUserId={authUser?.id ?? null}
            onVoiceStateChange={setInVoice}
            onRequestLogin={() => setAuthDialogOpen(true)}
            onLeaveRoom={handleLeaveRoom}
            onStartGame={async () => {
              const err = await wrap(transport.startGame(roomState.roomId, myPlayerId));
              if (!err) {
                void logSystemEvent({
                  eventType: 'GAME_STARTED',
                  actorSessionId: myPlayerId,
                  actorName: playerName,
                  roomId: roomState.roomId,
                  gameType: roomState.gameType,
                  message: `Bắt đầu ván ${GAME_CATALOG[roomState.gameType].name} tại phòng ${roomState.roomId}`,
                  metadata: { mode: roomState.mode, playerCount: roomState.seats.length },
                });
              }
              return err;
            }}
            onRematch={() => wrap(transport.rematch(roomState.roomId, myPlayerId))}
            onBackToLobby={() => wrap(transport.backToLobby(roomState.roomId, myPlayerId))}
            onGameAction={(action) =>
              wrap(transport.sendGameAction(roomState.roomId, myPlayerId, action))
            }
            onSendChat={(text: string, channel: ChatChannel) =>
              wrap(transport.sendChat(roomState.roomId, myPlayerId, text, channel))
            }
            onUpdateSettings={(settings) =>
              wrap(transport.updateSettings(roomState.roomId, myPlayerId, settings))
            }
          />
        ) : viewMode === 'brand' ? (
          <BrandIdentityPage
            onBackToLobby={() => {
              setViewMode('lobby');
              window.history.pushState({}, '', '/');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          />
        ) : viewMode === 'admin' ? (
          !authReady ? (
            <div className="mx-auto flex max-w-md items-center justify-center px-4 py-20 text-sm text-[#64748b]">
              Đang kiểm tra quyền quản trị...
            </div>
          ) : isAdmin ? (
            <AdminDashboard
              adminEmail={authUser?.email ?? null}
              onBackToLobby={() => {
                setViewMode('lobby');
                window.history.pushState({}, '', '/');
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
            />
          ) : (
            <main className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-16">
              <Card className="w-full">
                <CardContent className="p-6 sm:p-8 flex flex-col items-center text-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2]">
                    <ShieldAlert className="h-6 w-6 text-[#DC2626]" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h1 className="text-lg font-extrabold text-[#0f172a]">
                      Khu vực Quản trị viên
                    </h1>
                    <p className="text-sm text-[#64748b]">
                      {authUser
                        ? 'Tài khoản hiện tại không có quyền quản trị hệ thống.'
                        : 'Vui lòng đăng nhập bằng tài khoản Quản trị viên để xem thông số và nhật ký hệ thống.'}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    {!authUser && (
                      <Button
                        variant="primary"
                        onClick={() => setAuthDialogOpen(true)}
                      >
                        <LogIn className="h-4 w-4" />
                        Đăng nhập Quản trị
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      onClick={() => {
                        setViewMode('lobby');
                        window.history.pushState({}, '', '/');
                      }}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Về trang chủ
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </main>
          )
        ) : (
          <HomeLobby
            authUser={authUser}
            onRequestLogin={() => setAuthDialogOpen(true)}
            onJoinRoom={joinRoomById}
            onOpenCreate={handleOpenCreate}
            onOpenBrand={() => {
              setViewMode('brand');
              setUrlError(null);
              window.history.pushState({}, '', '/brand');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          />
        )}
      </div>

      <CreateRoomDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        gameType={createGameType}
        initialMode={createMode}
        onSubmit={handleCreateRoom}
      />
    </div>
  );
}

export default App;
