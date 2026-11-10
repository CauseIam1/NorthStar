"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */

interface RatioPoint {
  time: number;
  value: number;
}

interface AssetRatioStream {
  pair: string;         // e.g. "$TRUMP/XRP"
  base: string;
  quote: string;
  history: RatioPoint[];
}

interface PiWebSocketMessage {
  type: string;
  state?: string;
  payload?: unknown;
}

/* ─────────────────────────────────────────────
   Whitelist assets (meme + base only, no stables)
   ───────────────────────────────────────────── */

const CHART_ASSETS_LEFT = [
  { currency: "$TRUMP", issuer: "r3iM2Ffe9Krgn6n3qhHj2oe8kiJMKB63s7", label: "TRUMP" },
  { currency: "MELANIA", issuer: "rsqo1sPRFE2uXgAWWzoXiD35ZwRmHv78dC", label: "MELANIA" },
  { currency: "404", issuer: "raHJ4Jz9PYk356wWaDMYw79B17iWtfsSMi", label: "404" },
  { currency: "X", issuer: "ruxT12tH2mrccHFDjnjqWyGfAxYxYMHLA", label: "X" },
  { currency: "BEAR", issuer: "rBEARGUAsyu7tUw53rufQzFdWmJHpJEqFW", label: "BEAR" },
];

const CHART_ASSETS_RIGHT = [
  { currency: "ATM", issuer: "raDZ4t8WPXkmDfJWMLBcNZmmSHmBC523NZ", label: "ATM" },
  { currency: "BARRONTRUMP", issuer: "rLQjAd5o5XrzLTW1SxHDLL9pwLTyti159E", label: "BARRON" },
  { currency: "LEDGERGUY", issuer: "rEUo2P65TfnhksXuietsjxUFCyYiiK83F5", label: "LEDGERGUY" },
  { currency: "Hand", issuer: "rssZy6J98oa9iYatGx5CcoTJPCnWTvL5Bg", label: "HAND" },
  { currency: "LedgerGirl", issuer: "r4h8BcTV9WkLWd1PqeHEhwPfHdBm7DinJ4", label: "LEDGERGIRL" },
  { currency: "XAH", issuer: "rswh1fvyLqHizBS2awu1vs6QcmwTBd9qiv", label: "XAH" },
  { currency: "SGB", issuer: "rctArjqVvTHihekzDeecKo6mkTYTUSBNc", label: "SGB" },
  { currency: "FLR", issuer: "rcxJwVnftZzXqyH9YheB8TgeiZUhNo1Eu", label: "FLR" },
];

/* ─────────────────────────────────────────────
   MiniChart sub-component
   ───────────────────────────────────────────── */

function MiniChart({
  label,
  data,
  color,
}: {
  label: string;
  data: RatioPoint[];
  color: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="border border-zinc-800 bg-zinc-950/80 rounded-sm p-1.5 flex flex-col gap-0.5 h-[110px]">
        <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider">
          {label}
        </span>
        <div className="flex-1 flex items-center justify-center text-[9px] text-zinc-700">
          NO DATA
        </div>
      </div>
    );
  }

  const last = data[data.length - 1];
  const first = data[0];
  const delta = first ? ((last.value - first.value) / first.value) * 100 : 0;

  return (
    <div className="border border-zinc-800 bg-zinc-950/80 rounded-sm p-1.5 flex flex-col gap-0.5 h-[110px]">
      <div className="flex items-center justify-between">
        <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider">
          {label}
        </span>
        <span
          className="text-[8px] font-mono"
          style={{ color: delta >= 0 ? "#34d399" : "#f87171" }}
        >
          {delta >= 0 ? "+" : ""}
          {delta.toFixed(2)}%
        </span>
      </div>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <XAxis dataKey="time" hide />
            <YAxis domain={["auto", "auto"]} hide />
            <Tooltip
              contentStyle={{
                background: "#09090b",
                border: "1px solid #27272a",
                borderRadius: "2px",
                fontSize: "9px",
                fontFamily: "JetBrains Mono, monospace",
                padding: "2px 6px",
              }}
              labelStyle={{ color: "#a1a1aa" }}
              formatter={(v: number) => [v.toFixed(8), label]}
              labelFormatter={(t: number) =>
                new Date(t).toLocaleTimeString("en-US", { hour12: false })
              }
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={1}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main Miss Pi Page
   ───────────────────────────────────────────── */

export default function MissPiPage() {
  const [leftRatios, setLeftRatios] = useState<AssetRatioStream[]>([]);
  const [rightRatios, setRightRatios] = useState<AssetRatioStream[]>([]);
  const [wsState, setWsState] = useState<Record<string, string>>({});
  const [cvAlerts, setCvAlerts] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const sseRef = useRef<EventSource | null>(null);

  /* ── SSE: whitelist ratios ── */
  useEffect(() => {
    const es = new EventSource("/api/pi/whitelist-ratios");
    sseRef.current = es;

    es.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (payload.type === "ratios") {
          const all: AssetRatioStream[] = payload.data;
          setLeftRatios(
            all.filter((r) =>
              CHART_ASSETS_LEFT.some((a) => r.base === a.currency)
            )
          );
          setRightRatios(
            all.filter((r) =>
              CHART_ASSETS_RIGHT.some((a) => r.base === a.currency)
            )
          );
        }
      } catch {
        // ignore malformed frames
      }
    };

    es.onerror = () => {
      // SSE will auto-reconnect
    };

    return () => {
      es.close();
    };
  }, []);

  /* ── WebSocket: state machine bridge ── */
  const connectWs = useCallback(() => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${protocol}://${window.location.hostname}:3001`);
    wsRef.current = ws;

    ws.onopen = () => console.log("[miss-pi] WS bridge connected");
    ws.onmessage = (evt) => {
      try {
        const msg: PiWebSocketMessage = JSON.parse(evt.data);
        if (msg.type === "state" && msg.state) {
          setWsState((prev) => ({ ...prev, [msg.state!]: "active" }));
          // auto-clear transient states after 3s
          if (msg.state !== "is_speaking") {
            setTimeout(() => {
              setWsState((prev) => {
                const next = { ...prev };
                delete next[msg.state!];
                return next;
              });
            }, 3000);
          }
        }
        if (msg.type === "cv_alert") {
          setCvAlerts((prev) =>
            [...prev, `[${new Date().toLocaleTimeString()}] ${msg.payload}`].slice(-8)
          );
        }
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      setTimeout(connectWs, 3000);
    };
  }, []);

  useEffect(() => {
    connectWs();
    return () => {
      wsRef.current?.close();
    };
  }, [connectWs]);

  /* ── Chart color palette ── */
  const leftColors = ["#00a8ff", "#e84118", "#fbc531", "#9c88ff", "#4cd137"];
  const rightColors = [
    "#e84118", "#fbc531", "#9c88ff", "#4cd137", "#00a8ff",
    "#ff6b6b", "#a29bfe", "#fd79a8",
  ];

  /* ── State indicator helpers ── */
  const stateActive = (key: string) => !!wsState[key];

  return (
    <div className="h-full w-full bg-zinc-950 text-zinc-200 flex flex-col overflow-hidden">
      {/* ── Top status bar ── */}
      <div className="h-7 border-b border-zinc-800 flex items-center px-3 gap-4 text-[9px] font-mono select-none shrink-0">
        <span className="text-cyan-400 font-bold tracking-widest">
          MISS PI // REMOTE CO-PILOT
        </span>
        <span className="text-zinc-600">|</span>
        <span
          className={`transition-colors ${
            stateActive("intent_initiated") ? "text-amber-400" : "text-zinc-600"
          }`}
        >
          {stateActive("intent_initiated") ? "● INTENT" : "○ intent"}
        </span>
        <span
          className={`transition-colors ${
            stateActive("active_listening") ? "text-emerald-400 animate-pulse" : "text-zinc-600"
          }`}
        >
          {stateActive("active_listening") ? "● LISTENING" : "○ listening"}
        </span>
        <span
          className={`transition-colors ${
            stateActive("is_speaking") ? "text-cyan-400" : "text-zinc-600"
          }`}
        >
          {stateActive("is_speaking") ? "● SPEAKING" : "○ speaking"}
        </span>
        <span
          className={`transition-colors ${
            stateActive("gesture_salute") ? "text-violet-400" : "text-zinc-600"
          }`}
        >
          {stateActive("gesture_salute") ? "● SALUTE" : "○ salute"}
        </span>
        <span
          className={`transition-colors ${
            stateActive("behavior_staged") ? "text-rose-400" : "text-zinc-600"
          }`}
        >
          {stateActive("behavior_staged") ? "● STAGED" : "○ staged"}
        </span>
        <span className="ml-auto text-zinc-600">
          WS: {wsRef.current?.readyState === 1 ? "LIVE" : "---"}
        </span>
      </div>

      {/* ── Three-column grid ── */}
      <div className="flex-1 grid grid-cols-[280px_1fr_320px] gap-0 min-h-0">
        {/* ── LEFT COLUMN ── */}
        <aside className="border-r border-zinc-800 flex flex-col overflow-hidden">
          {/* Webcam viewport */}
          <div className="relative aspect-video m-2 border border-zinc-700 bg-black rounded-sm overflow-hidden shrink-0">
            {/* Placeholder video feed */}
            <video
              id="miss-pi-webcam"
              autoPlay
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 bg-transparent pointer-events-none z-10">
              {/* Scanline overlay */}
              <div className="absolute inset-0 miss-pi-scanlines" />
              {/* Terminal-blue tint */}
              <div className="absolute inset-0 bg-cyan-500/10" />
              {/* Pixel noise */}
              <div className="absolute inset-0 miss-pi-noise" />
              {/* Corner brackets */}
              <div className="absolute top-2 left-2 w-4 h-4 border-t border-l border-cyan-500/60" />
              <div className="absolute top-2 right-2 w-4 h-4 border-t border-r border-cyan-500/60" />
              <div className="absolute bottom-2 left-2 w-4 h-4 border-b border-l border-cyan-500/60" />
              <div className="absolute bottom-2 right-2 w-4 h-4 border-b border-r border-cyan-500/60" />
              {/* Label */}
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[7px] font-mono text-cyan-500/70 tracking-[0.3em] uppercase">
                SECURE FEED // CH-7
              </span>
            </div>
          </div>

          {/* CV Alert ticker */}
          {cvAlerts.length > 0 && (
            <div className="mx-2 mb-1 px-2 py-1 bg-amber-500/5 border border-amber-500/20 rounded-sm text-[8px] font-mono text-amber-400/80 max-h-16 overflow-y-auto">
              {cvAlerts.map((a, i) => (
                <div key={i} className="truncate">{a}</div>
              ))}
            </div>
          )}

          {/* 5 Left charts */}
          <div className="flex-1 flex flex-col gap-1 px-2 pb-2 overflow-y-auto min-h-0">
            {CHART_ASSETS_LEFT.map((asset, i) => {
              const stream = leftRatios.find((r) => r.base === asset.currency);
              return (
                <MiniChart
                  key={asset.currency}
                  label={`${asset.label}/XRP`}
                  data={stream?.history ?? []}
                  color={leftColors[i]}
                />
              );
            })}
          </div>
        </aside>

        {/* ── CENTER COLUMN: Holodeck main stage ── */}
        <main className="relative flex items-center justify-center bg-zinc-950 overflow-hidden">
          {/* Ambient grid background */}
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(0,168,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(0,168,255,0.3) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />

          {/* Center content placeholder — the active Holodeck module renders here */}
          <div className="relative z-10 text-center select-none">
            <div className="text-[10px] font-mono text-zinc-600 tracking-[0.4em] uppercase mb-3">
              Holodeck // Active Module
            </div>
            <div className="w-64 h-64 rounded-full border border-cyan-500/20 flex items-center justify-center mx-auto animate-pulse">
              <div className="w-48 h-48 rounded-full border border-cyan-500/10 flex items-center justify-center">
                <div className="w-32 h-32 rounded-full border border-cyan-500/5 flex items-center justify-center">
                  <span className="text-cyan-400 text-4xl font-bold tracking-widest">
                    π
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 text-[9px] font-mono text-zinc-500">
              MISS PI // STANDBY
            </div>
          </div>
        </main>

        {/* ── RIGHT COLUMN ── */}
        <aside className="border-l border-zinc-800 flex flex-col gap-1 px-2 py-2 overflow-y-auto min-h-0">
          {CHART_ASSETS_RIGHT.map((asset, i) => {
            const stream = rightRatios.find((r) => r.base === asset.currency);
            return (
              <MiniChart
                key={asset.currency}
                label={`${asset.label}/XRP`}
                data={stream?.history ?? []}
                color={rightColors[i]}
              />
            );
          })}
        </aside>
      </div>
    </div>
  );
}