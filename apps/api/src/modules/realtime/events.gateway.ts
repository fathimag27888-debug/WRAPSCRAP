import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as jwt from 'jsonwebtoken';
import { env } from '../../config/env';

@WebSocketGateway({
  cors: { origin: true, credentials: true },
})
export class EventsGateway {
  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token as string | undefined;
    if (token) {
      try {
        client.data.user = jwt.verify(token, env.jwtAccessSecret);
      } catch {
        // Unauthenticated sockets cannot join private user rooms
      }
    }
  }

  @SubscribeMessage('booking:subscribe')
  handleSubscribe(@ConnectedSocket() client: Socket, @MessageBody() bookingId: string) {
    if (typeof bookingId === 'string' && bookingId.length > 0 && client.data.user) {
      client.join(`booking:${bookingId}`);
      return { subscribed: bookingId };
    }
    return { error: 'Unauthorized or invalid bookingId' };
  }

  @SubscribeMessage('collector:location')
  handleLocation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { bookingId: string; lat: number; lng: number },
  ) {
    if (client.data.user?.role === 'COLLECTOR' && payload?.bookingId) {
      this.server.to(`booking:${payload.bookingId}`).emit('collector:location', {
        ...payload,
        timestamp: new Date().toISOString(),
      });
    }
  }

  emitBookingEvent(bookingId: string, event: string, data: unknown) {
    if (this.server) {
      this.server.to(`booking:${bookingId}`).emit(event, data);
    }
  }
}
