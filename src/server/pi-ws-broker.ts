/**
 * Miss Pi WebSocket State Machine Broker
 *
 * Central state broker coordinating real-time physical-to-digital
 * interactions between the Dell 7910 server and the edge Raspberry Pi 5.
 *
 * State machine broadcasts:
 *   intent_initiated  – Hand near microphone, pre-load UI states
 *   active_listening  – Physical mic unmuted, operator speaking
 *   is_speaking       – Miss Pi's Kokoro engine generating audio
 *   gesture_salute    – Toggle presence monitoring (departure/wake)
 *   behavior_staged   – Pattern engine requesting verbal confirmation
 */

import { WebSocketServer, WebSocket } from "ws";
import { Server as HttpServer } from "http";

/* ─────────────────────────────────────────────
   State types
   ───────────────────────────────────────────── */

export type PiState =
  | "intent_initiated"
  | "active_listening"
  | "is_speaking"
  | "gesture_salute"
  | "behavior_staged";

export interface PiStateMessage {
  type: "state_change";
  state: PiState;
  active: boolean;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface PiBehaviorMessage {
  type: "behavior_staged";
  macro: StagedMacro;
  timestamp: number;
}

export interface StagedMacro {
  id: string;
  label: string;
  steps: string[];
  repeatCount: number;
  windowHours: number;
}

export interface PiBroadcastMessage {
  type: "broadcast";
  event: string;
  payload: unknown;
  timestamp: number;
}

export type PiMessage = PiStateMessage | PiBehaviorMessage | PiBroadcastMessage;

/* ─────────────────────────────────────────────
   Client tracking
   ───────────────────────────────────────────── */

interface PiClient {
  ws: WebSocket;
  id: string;
  role: "pi" | "server" | "monitor";
  connectedAt: number;
}

/* ─────────────────────────────────────────────
   Broker class
   ───────────────────────────────────────────── */

export class PiWebSocketBroker {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, PiClient> = new Map();
  private stateLedger: Map<PiState, boolean> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Initialize all states to false
    const states: PiState[] = [
      "intent_initiated",
      "active_listening",
      "is_speaking",
      "gesture_salute",
      "behavior_staged",
    ];
    for (const s of states) {
      this.stateLedger.set(s, false);
    }
  }

  /**
   * Attach the WebSocket server to an existing HTTP server.
   */
  attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ server, path: "/ws/pi" });

    this.wss.on("connection", (ws: WebSocket, req) => {
      const clientId = `pi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const role = this.determineRole(req);

      const client: PiClient = {
        ws,
        id: clientId,
        role,
        connectedAt: Date.now(),
      };

      this.clients.set(ws, client);
      console.log(
        `[PiWS] Client connected: ${clientId} (role: ${role}) — total clients: ${this.clients.size}`
      );

      // Send current full state snapshot to new client
      this.sendStateSnapshot(ws);

      // Handle incoming messages
      ws.on("message", (raw) => {
        try {
          const msg: PiMessage = JSON.parse(raw.toString());
          this.handleIncoming(ws, msg);
        } catch (err) {
          console.error("[PiWS] Invalid message from", clientId, err);
        }
      });

      // Handle disconnect
      ws.on("close", (code, reason) => {
        this.clients.delete(ws);
        console.log(
          `[PiWS] Client disconnected: ${clientId} (code: ${code}) — remaining: ${this.clients.size}`
        );
      });

      // Handle errors
      ws.on("error", (err) => {
        console.error(`[PiWS] Client error ${clientId}:`, err.message);
        this.clients.delete(ws);
      });
    });

    // Start heartbeat
    this.startHeartbeat();

    console.log("[PiWS] WebSocket broker attached at /ws/pi");
  }

  /**
   * Determine client role from connection headers/query.
   */
  private determineRole(req: import("http").IncomingMessage): PiClient["role"] {
    const url = new URL(req.url ?? "/", "http://localhost");
    const roleParam = url.searchParams.get("role");
    if (roleParam === "pi" || roleParam === "server" || roleParam === "monitor") {
      return roleParam;
    }
    // Default: if connecting from localhost, treat as server; otherwise pi
    const remote = req.socket.remoteAddress;
    if (remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1") {
      return "server";
    }
    return "pi";
  }

  /**
   * Send the full current state ledger to a specific client.
   */
  private sendStateSnapshot(ws: WebSocket): void {
    const snapshot: PiStateMessage[] = [];
    for (const [state, active] of this.stateLedger.entries()) {
      snapshot.push({
        type: "state_change",
        state,
        active,
        timestamp: Date.now(),
      });
    }
    this.safeSend(ws, { type: "broadcast", event: "state_snapshot", payload: snapshot, timestamp: Date.now() });
  }

  /**
   * Handle an incoming message from a client.
   * The Pi (or CV service) can push state changes; the broker
   * validates and rebroadcasts to all other clients.
   */
  private handleIncoming(ws: WebSocket, msg: PiMessage): void {
    const client = this.clients.get(ws);
    if (!client) return;

    switch (msg.type) {
      case "state_change": {
        // Only pi and server roles can mutate state
        if (client.role === "monitor") {
          console.warn(`[PiWS] Monitor client ${client.id} attempted state mutation — ignored`);
          return;
        }

        const current = this.stateLedger.get(msg.state);
        if (current === undefined) {
          console.warn(`[PiWS] Unknown state: ${msg.state}`);
          return;
        }

        // Update ledger
        this.stateLedger.set(msg.state, msg.active);
        console.log(
          `[PiWS] State change: ${msg.state} = ${msg.active} (from ${client.id})`
        );

        // Broadcast to ALL clients (including sender for confirmation)
        this.broadcast(msg, ws);
        break;
      }

      case "behavior_staged": {
        // Only server/CV can stage behaviors
        if (client.role === "pi") {
          console.warn(`[PiWS] Pi client ${client.id} attempted to stage behavior — ignored`);
          return;
        }

        console.log(
          `[PiWS] Behavior staged: ${msg.macro.label} (${msg.macro.repeatCount}x) from ${client.id}`
        );

        // Set behavior_staged state
        this.stateLedger.set("behavior_staged", true);

        // Broadcast to all
        this.broadcast(msg, ws);
        break;
      }

      case "broadcast": {
        // Relay broadcasts to all other clients
        this.broadcast(msg, ws);
        break;
      }

      default:
        console.warn(`[PiWS] Unknown message type from ${client.id}`);
    }
  }

  /**
   * Broadcast a message to all connected clients.
   * Optionally exclude the sender.
   */
  private broadcast(msg: PiMessage, exclude?: WebSocket): void {
    const payload = JSON.stringify(msg);
    let sent = 0;
    for (const [ws, client] of this.clients.entries()) {
      if (ws === exclude) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
        sent++;
      }
    }
    if (sent > 0) {
      console.log(`[PiWS] Broadcast "${msg.type}" to ${sent} clients`);
    }
  }

  /**
   * Send a message to a specific client safely.
   */
  private safeSend(ws: WebSocket, msg: PiMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  /**
   * Heartbeat to keep connections alive and detect dead clients.
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      for (const [ws, client] of this.clients.entries()) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        } else {
          // Clean up stale connections
          this.clients.delete(ws);
          console.log(`[PiWS] Stale client removed: ${client.id}`);
        }
      }
    }, 15_000);
  }

  /**
   * Get current state ledger (for HTTP polling fallback).
   */
  getStateLedger(): Record<string, boolean> {
    const ledger: Record<string, boolean> = {};
    for (const [k, v] of this.stateLedger.entries()) {
      ledger[k] = v;
    }
    return ledger;
  }

  /**
   * Get connected client count.
   */
  getClientCount(): number {
    return this.clients.size;
  }

  /**
   * Graceful shutdown.
   */
  shutdown(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    for (const [ws] of this.clients.entries()) {
      ws.close(1001, "Server shutting down");
    }
    this.clients.clear();
    if (this.wss) {
      this.wss.close();
    }
    console.log("[PiWS] Broker shut down");
  }
}

/* ─────────────────────────────────────────────
   Singleton export
   ───────────────────────────────────────────── */

export const piBroker = new PiWebSocketBroker();