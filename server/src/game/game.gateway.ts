import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { type OnGatewayConnection, type OnGatewayDisconnect, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { WebSocket } from 'ws';
import type { z } from 'zod';
import { AuthService } from '../auth/auth.service';
import { ErrorCode } from '../error-code';
import { UsersService } from '../users/users.service';
import { LobbyService } from './lobby.service';
import { actionMessage, authMessage, joinMessage, readyMessage } from './protocol';
import type { Client } from './room';

const AUTH_TIMEOUT_MS = 10_000;
// Cloudflare closes a WebSocket that is silent for 100 s; a ping every 25 s also finds dead connections.
const PING_INTERVAL_MS = 25_000;

interface Connection {
  socket: WebSocket;
  client?: Client;
  alive: boolean;
  authTimer?: NodeJS.Timeout;
  replaced?: boolean; // the same player opened the game elsewhere; this connection no longer speaks for them
}

/** The real-time part of the online mode, at /ws. The first message must be "auth" with a token from /api/auth. */
@WebSocketGateway({ path: '/ws' })
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
  private readonly logger = new Logger(GameGateway.name);
  private readonly connections = new Map<WebSocket, Connection>();
  private readonly byUser = new Map<number, Connection>();
  private readonly pingTimer = setInterval(() => this.ping(), PING_INTERVAL_MS);

  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly lobby: LobbyService,
  ) {}

  onModuleDestroy() {
    clearInterval(this.pingTimer);
  }

  handleConnection(socket: WebSocket) {
    const connection: Connection = { socket, alive: true };
    connection.authTimer = setTimeout(() => socket.close(4001, 'auth timeout'), AUTH_TIMEOUT_MS);
    socket.on('pong', () => (connection.alive = true));
    this.connections.set(socket, connection);
  }

  handleDisconnect(socket: WebSocket) {
    const connection = this.connections.get(socket);
    this.connections.delete(socket);
    if (!connection) return;
    clearTimeout(connection.authTimer);
    const userId = connection.client?.userId;
    if (userId === undefined || connection.replaced) return;
    this.byUser.delete(userId);
    this.lobby.disconnect(userId);
  }

  @SubscribeMessage('auth')
  async onAuth(socket: WebSocket, data: unknown) {
    const connection = this.connections.get(socket);
    const message = authMessage.safeParse(data);
    if (!connection || connection.client || !message.success) return;
    const userId = await this.auth.verifyToken(message.data.token);
    const user = userId === null ? undefined : await this.users.findById(userId);
    if (!user || socket.readyState !== socket.OPEN) {
      this.send(socket, 'error', { code: ErrorCode.UNAUTHORIZED });
      return socket.close(4001, 'unauthorized');
    }
    clearTimeout(connection.authTimer);

    // One connection per player: a newer tab takes over from the older one.
    const previous = this.byUser.get(user.id);
    if (previous) {
      previous.replaced = true;
      this.send(previous.socket, 'error', { code: ErrorCode.REPLACED });
      previous.socket.close(4002, 'replaced');
      this.lobby.leaveQueue(user.id);
    }
    connection.client = {
      userId: user.id,
      name: user.name,
      rating: user.rating,
      send: (event, payload) => this.send(socket, event, payload),
    };
    this.byUser.set(user.id, connection);
    this.send(socket, 'authed', { name: user.name, rating: user.rating });

    // Back after a dropped connection or a reload: the room (and the battle) carries on.
    const room = this.lobby.roomOf(user.id);
    room?.reconnect(connection.client);
  }

  @SubscribeMessage('queue')
  onQueue(socket: WebSocket) {
    this.withClient(socket, (client) => this.lobby.enqueue(client));
  }

  @SubscribeMessage('createRoom')
  onCreateRoom(socket: WebSocket) {
    this.withClient(socket, (client) => this.lobby.createRoom(client));
  }

  @SubscribeMessage('joinRoom')
  onJoinRoom(socket: WebSocket, data: unknown) {
    this.withClient(socket, (client) => {
      const message = joinMessage.safeParse(data);
      if (!message.success) return client.send('error', { code: ErrorCode.ROOM_NOT_FOUND });
      this.lobby.joinRoom(client, message.data.code);
    });
  }

  /** Leaves the queue and the room. */
  @SubscribeMessage('leave')
  onLeave(socket: WebSocket) {
    this.withClient(socket, (client) => this.lobby.leaveAll(client.userId));
  }

  @SubscribeMessage('loaded')
  onLoaded(socket: WebSocket) {
    this.withClient(socket, (client) => this.lobby.roomOf(client.userId)?.setLoaded(client.userId));
  }

  @SubscribeMessage('ready')
  onReady(socket: WebSocket, data: unknown) {
    this.withMessage(socket, data, readyMessage, (client, message) => this.lobby.roomOf(client.userId)?.setReady(client.userId, message.ready));
  }

  @SubscribeMessage('action')
  onAction(socket: WebSocket, data: unknown) {
    this.withMessage(socket, data, actionMessage, (client, action) => this.lobby.roomOf(client.userId)?.action(client.userId, action));
  }

  @SubscribeMessage('surrender')
  onSurrender(socket: WebSocket) {
    this.withClient(socket, (client) => this.lobby.roomOf(client.userId)?.surrender(client.userId));
  }

  private withClient(socket: WebSocket, handle: (client: Client) => void) {
    const client = this.connections.get(socket)?.client;
    if (client) handle(client);
    else this.send(socket, 'error', { code: ErrorCode.UNAUTHORIZED });
  }

  private withMessage<T>(socket: WebSocket, data: unknown, schema: z.ZodType<T>, handle: (client: Client, message: T) => void) {
    this.withClient(socket, (client) => {
      const message = schema.safeParse(data);
      if (message.success) handle(client, message.data);
    });
  }

  private send(socket: WebSocket, event: string, data: unknown) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify({ event, data }));
  }

  private ping() {
    for (const connection of this.connections.values()) {
      if (!connection.alive) {
        connection.socket.terminate();
        continue;
      }
      connection.alive = false;
      connection.socket.ping();
    }
  }

  get onlineCount(): number {
    return this.byUser.size;
  }
}
