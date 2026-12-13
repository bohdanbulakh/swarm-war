import { z } from 'zod';
import { ActionKind } from './enums';

// Messages between the browser and the server over the WebSocket at /ws, as {"event": ..., "data": ...}.
// Browser -> server: the schemas below. Server -> browser: room, queued, countdown, countdownCancelled, start,
// snapshot, end, roomClosed, error (see room.ts and game.gateway.ts for their fields).

const nodeIndex = z.number().int().min(0).max(200);

export const authMessage = z.object({ token: z.string().min(1).max(1000) });
export const joinMessage = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/) });
export const readyMessage = z.object({ ready: z.boolean() });

export const actionMessage = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal(ActionKind.Route), from: nodeIndex, to: nodeIndex }), // lays a route, or cancels it if there is one
  z.object({ kind: z.literal(ActionKind.Upgrade), node: nodeIndex }),
]);

export type Action = z.infer<typeof actionMessage>;
