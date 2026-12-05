import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { RoomManager } from './roomManager';
import { isValidRoomId, normalizeRoomId } from '../shared/roomId';
import type { ChatChannel, GameType, PlayMode, RoomSettings } from '../shared/types';

const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const pinnedPort = Boolean(process.env.PORT);
const initialPort = Number(process.env.PORT) || 3100;

interface SocketIdentity {
  playerId: string;
  playerName: string;
  roomId: string | null;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: true, credentials: true },
  });

  const roomManager = new RoomManager();
  const socketIdentityMap = new Map<string, SocketIdentity>();
  const playerSocketMap = new Map<string, Set<string>>(); // playerId -> socketIds

  function broadcastRoomState(roomId: string) {
    const room = roomManager.getRoom(roomId);
    if (!room) return;
    const socketsInRoom = io.sockets.adapter.rooms.get(roomId);
    if (!socketsInRoom) return;

    for (const socketId of socketsInRoom) {
      const ident = socketIdentityMap.get(socketId);
      const state = roomManager.getPublicRoomState(roomId, ident?.playerId ?? null);
      if (state) {
        io.to(socketId).emit('room:state', state);
      }
    }
  }

  roomManager.setUpdateCallback(broadcastRoomState);

  // Werewolf phase tick every 500ms
  const tickInterval = setInterval(() => {
    const updated = roomManager.tickWerewolfRooms(Date.now());
    for (const roomId of updated) {
      broadcastRoomState(roomId);
    }
  }, 500);

  // REST API endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: roomManager.getRoomCount(),
      mode: isProd ? 'production' : 'development',
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicSummaries() });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const roomId = normalizeRoomId(req.params.roomId);
    if (!isValidRoomId(roomId)) {
      res.status(400).json({ error: 'Mã phòng phải có định dạng 2 chữ + 6 số (VD: AI123456).' });
      return;
    }
    const room = roomManager.getRoom(roomId);
    if (!room) {
      res.status(404).json({ error: `Phòng ${roomId} không tồn tại.` });
      return;
    }
    const summary = roomManager.listPublicSummaries().find((r) => r.roomId === roomId);
    res.json({ room: summary });
  });

  io.on('connection', (socket: Socket) => {
    const auth = socket.handshake.auth as { playerId?: string; playerName?: string } | undefined;
    const playerId =
      typeof auth?.playerId === 'string' && auth.playerId.trim()
        ? auth.playerId.trim()
        : `P_${socket.id}`;
    const playerName =
      typeof auth?.playerName === 'string' && auth.playerName.trim()
        ? auth.playerName.trim().slice(0, 28)
        : 'Khách';

    socketIdentityMap.set(socket.id, { playerId, playerName, roomId: null });
    if (!playerSocketMap.has(playerId)) playerSocketMap.set(playerId, new Set());
    playerSocketMap.get(playerId)!.add(socket.id);

    socket.on(
      'room:create',
      (
        payload: {
          playerName?: string;
          gameType: GameType;
          mode: PlayMode;
          customRoomId?: string;
          settings?: Partial<RoomSettings>;
          autoStart?: boolean;
        },
        ack?: (res: { ok: boolean; roomId?: string; state?: unknown; error?: string }) => void
      ) => {
        const ident = socketIdentityMap.get(socket.id)!;
        const name = payload.playerName?.trim() || ident.playerName;
        ident.playerName = name;

        if (ident.roomId) {
          socket.leave(ident.roomId);
          roomManager.leaveRoom(ident.roomId, ident.playerId);
          broadcastRoomState(ident.roomId);
        }

        const res = roomManager.createRoom({
          playerId: ident.playerId,
          playerName: name,
          gameType: payload.gameType,
          mode: payload.mode,
          customRoomId: payload.customRoomId,
          settings: payload.settings,
          autoStart: payload.autoStart,
        });

        if (res.error || !res.room) {
          ack?.({ ok: false, error: res.error ?? 'Không thể tạo phòng.' });
          return;
        }

        ident.roomId = res.room.roomId;
        socket.join(res.room.roomId);
        const state = roomManager.getPublicRoomState(res.room.roomId, ident.playerId);
        ack?.({ ok: true, roomId: res.room.roomId, state });
        broadcastRoomState(res.room.roomId);
      }
    );

    socket.on(
      'room:join',
      (
        payload: { roomId: string; playerName?: string },
        ack?: (res: { ok: boolean; state?: unknown; error?: string }) => void
      ) => {
        const ident = socketIdentityMap.get(socket.id)!;
        const name = payload.playerName?.trim() || ident.playerName;
        ident.playerName = name;

        const targetRoomId = normalizeRoomId(payload.roomId);
        if (ident.roomId && ident.roomId !== targetRoomId) {
          socket.leave(ident.roomId);
          roomManager.leaveRoom(ident.roomId, ident.playerId);
          broadcastRoomState(ident.roomId);
        }

        const res = roomManager.joinRoom(targetRoomId, ident.playerId, name);
        if (res.error || !res.room) {
          ack?.({ ok: false, error: res.error ?? 'Không thể tham gia phòng.' });
          return;
        }

        ident.roomId = res.room.roomId;
        socket.join(res.room.roomId);
        const state = roomManager.getPublicRoomState(res.room.roomId, ident.playerId);
        ack?.({ ok: true, state });
        broadcastRoomState(res.room.roomId);
      }
    );

    socket.on('room:leave', (ack?: (res: { ok: boolean }) => void) => {
      const ident = socketIdentityMap.get(socket.id);
      if (ident?.roomId) {
        const oldRoom = ident.roomId;
        socket.leave(oldRoom);
        roomManager.leaveRoom(oldRoom, ident.playerId);
        ident.roomId = null;
        broadcastRoomState(oldRoom);
      }
      ack?.({ ok: true });
    });

    socket.on('room:ready', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
      const res = roomManager.toggleReady(ident.roomId, ident.playerId);
      if (res.error) return ack?.({ ok: false, error: res.error });
      broadcastRoomState(ident.roomId);
      ack?.({ ok: true });
    });

    socket.on(
      'room:settings',
      (settings: Partial<RoomSettings>, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const ident = socketIdentityMap.get(socket.id);
        if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
        const res = roomManager.updateRoomSettings(ident.roomId, ident.playerId, settings);
        if (res.error) return ack?.({ ok: false, error: res.error });
        broadcastRoomState(ident.roomId);
        ack?.({ ok: true });
      }
    );

    socket.on('room:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
      const res = roomManager.startGame(ident.roomId, ident.playerId);
      if (res.error) return ack?.({ ok: false, error: res.error });
      broadcastRoomState(ident.roomId);
      ack?.({ ok: true });
    });

    socket.on('room:rematch', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
      const res = roomManager.rematchGame(ident.roomId, ident.playerId);
      if (res.error) return ack?.({ ok: false, error: res.error });
      broadcastRoomState(ident.roomId);
      ack?.({ ok: true });
    });

    socket.on('room:back_to_lobby', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
      const res = roomManager.returnToLobby(ident.roomId, ident.playerId);
      if (res.error) return ack?.({ ok: false, error: res.error });
      broadcastRoomState(ident.roomId);
      ack?.({ ok: true });
    });

    socket.on(
      'game:action',
      (action: Record<string, unknown>, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const ident = socketIdentityMap.get(socket.id);
        if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
        const res = roomManager.handleGameAction(ident.roomId, ident.playerId, action);
        if (res.error) return ack?.({ ok: false, error: res.error });
        broadcastRoomState(ident.roomId);
        ack?.({ ok: true });
      }
    );

    socket.on(
      'chat:send',
      (
        payload: { text: string; channel?: ChatChannel },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const ident = socketIdentityMap.get(socket.id);
        if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
        const res = roomManager.sendChatMessage(
          ident.roomId,
          ident.playerId,
          payload.text,
          payload.channel ?? 'ALL'
        );
        if (res.error) return ack?.({ ok: false, error: res.error });
        broadcastRoomState(ident.roomId);
        ack?.({ ok: true });
      }
    );

    // WebRTC Voice Call Signaling
    socket.on(
      'voice:join',
      (
        payload: { muted?: boolean; deafened?: boolean } | undefined,
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const ident = socketIdentityMap.get(socket.id);
        if (!ident?.roomId) return ack?.({ ok: false, error: 'Chưa vào phòng.' });
        const res = roomManager.joinVoice(
          ident.roomId,
          ident.playerId,
          Boolean(payload?.muted),
          Boolean(payload?.deafened)
        );
        if (res.error) return ack?.({ ok: false, error: res.error });
        socket.to(ident.roomId).emit('voice:peer_joined', {
          playerId: ident.playerId,
          name: ident.playerName,
        });
        broadcastRoomState(ident.roomId);
        ack?.({ ok: true });
      }
    );

    socket.on('voice:leave', () => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return;
      roomManager.leaveVoice(ident.roomId, ident.playerId);
      socket.to(ident.roomId).emit('voice:peer_left', { playerId: ident.playerId });
      broadcastRoomState(ident.roomId);
    });

    socket.on('voice:state', (payload: { muted: boolean; deafened: boolean }) => {
      const ident = socketIdentityMap.get(socket.id);
      if (!ident?.roomId) return;
      roomManager.updateVoiceState(ident.roomId, ident.playerId, payload.muted, payload.deafened);
      broadcastRoomState(ident.roomId);
    });

    socket.on(
      'voice:signal',
      (payload: { targetPlayerId: string; signal: unknown }) => {
        const ident = socketIdentityMap.get(socket.id);
        if (!ident?.roomId) return;
        const targetSockets = playerSocketMap.get(payload.targetPlayerId);
        if (!targetSockets) return;
        for (const targetSocketId of targetSockets) {
          const targetIdent = socketIdentityMap.get(targetSocketId);
          if (targetIdent?.roomId === ident.roomId) {
            io.to(targetSocketId).emit('voice:signal', {
              fromPlayerId: ident.playerId,
              signal: payload.signal,
            });
          }
        }
      }
    );

    socket.on('disconnect', () => {
      const ident = socketIdentityMap.get(socket.id);
      socketIdentityMap.delete(socket.id);
      if (!ident) return;

      const set = playerSocketMap.get(ident.playerId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        playerSocketMap.delete(ident.playerId);
        if (ident.roomId) {
          roomManager.updateConnection(ident.roomId, ident.playerId, false);
          socket.to(ident.roomId).emit('voice:peer_left', { playerId: ident.playerId });
          broadcastRoomState(ident.roomId);
        }
      }
    });
  });

  // Frontend serving (Vite dev middleware or built dist/)
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Build output missing. Run npm run build first.');
      }
    });
  }

  // Listen with automatic port fallback if EADDRINUSE and PORT was not pinned
  const listenWithFallback = (port: number, retriesLeft: number) => {
    httpServer.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && !pinnedPort && retriesLeft > 0) {
        console.warn(`Port ${port} is busy, trying ${port + 1}...`);
        listenWithFallback(port + 1, retriesLeft - 1);
      } else {
        console.error('Server listen error:', err);
        clearInterval(tickInterval);
        process.exit(1);
      }
    });

    httpServer.listen(port, '0.0.0.0', () => {
      console.log(`Fast Games server listening on http://localhost:${port}`);
    });
  };

  listenWithFallback(initialPort, 10);
}

startServer();
