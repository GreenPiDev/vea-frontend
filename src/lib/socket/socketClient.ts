import { io, type Socket } from 'socket.io-client';
import { WS_URL } from '../api/apiBase';
import { getAccessToken } from '../api/authToken';

// One socket for the whole app — every hook that needs realtime data
// (useExhibitionVisitorCount, useRealtimeQuerySync consumers like
// NotificationBell, etc.) shares this connection instead of each opening
// its own. Lazily created, not auto-connected: nothing pays the connection
// cost until something actually needs realtime data.
//
// The JWT (if any) is read on EVERY (re)connect (auth callback) and sent as
// handshake auth so the backend's NotificationsGateway can join this socket
// to the user's personal room — see vea-api's notifications.gateway.ts. The
// socket often opens anonymously first (exhibition visitor count) and the
// user logs in afterwards, so login/logout call `reconnectSocket()` to
// re-handshake with the current token — otherwise a visitor who logged in
// mid-session would never receive notifications (e.g. a new offer pushed to
// the artist's /dashboard/artist/offers).
let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    const options = {
      transports: ['websocket'],
      autoConnect: false,
      auth: (cb: (data: { token?: string }) => void) => {
        const token = getAccessToken();
        cb(token ? { token } : {});
      },
    };
    // WS_URL undefined in dev → same origin, through the Vite /socket.io proxy.
    socket = WS_URL ? io(WS_URL, options) : io(options);
  }
  return socket;
}

export function connectSocket(): Socket {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket(): void {
  socket?.disconnect();
}

/**
 * Re-handshake with the current JWT (after login/logout). No-op if the
 * socket was never opened — its first connect reads the token anyway.
 * Server-side rooms are lost on reconnect; hooks that joined one re-join on
 * the socket's `connect` event.
 */
export function reconnectSocket(): void {
  if (!socket?.connected) return;
  socket.disconnect();
  socket.connect();
}
