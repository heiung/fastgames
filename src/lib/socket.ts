import { io, type Socket } from 'socket.io-client';
import { getSavedPlayerName, getTabPlayerId } from './session';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(window.location.origin, {
      auth: {
        playerId: getTabPlayerId(),
        playerName: getSavedPlayerName(),
      },
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}

export function reconnectSocketWithProfile(playerName: string) {
  const s = getSocket();
  s.auth = {
    playerId: getTabPlayerId(),
    playerName,
  };
  if (s.connected) {
    s.disconnect().connect();
  } else {
    s.connect();
  }
}
