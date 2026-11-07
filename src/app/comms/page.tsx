'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

// ─────────────────────────────────────
// Types
// ─────────────────────────────────────

interface PendingPayload {
  id: string
  asset: string
  amount: string
  targetAsset: string
  createdAt: string
  status: 'PENDING_SIGNATURE' | 'EXPIRED' | 'SIGNED' | 'REJECTED'
  description: string
}

interface AlertRule {
  id: string
  name: string
  description: string
  enabled: boolean
  lastFiredAt: string | null
  status: 'ACTIVE' | 'MUTED' | 'PAUSED'
}

interface TelemetryLogEntry {
  timestamp: string
  ruleName: string
  triggerValue: string
  status: string
  message: string
}

interface MuteState {
  muted: boolean
  mutedAt: string | null
  mutedBy: string | null
}

// ─────────────────────────────────────
// Sub-components
// ─────────────────────────────────────

/**
 * GatewayWindow — Dead-center focal point.
 * When payloads are pending: breathing XRP Blue/Purple animations.
 * When clear: clean, unobstructed void.
 */
function GatewayWindow({
  payloads,
  loading,
}: {
  payloads: PendingPayload[]
  loading: boolean
}) {
  const hasPending = payloads.some((p) => p.status === 'PENDING_SIGNATURE')

  return (
    <div className="relative flex flex-col items-center justify-center w-full max-w-2xl mx-auto">
      {/* ── Clean Void State (no pending payloads) ── */}
      {!hasPending && !loading && (
        <div className="flex flex-col items-center gap-6 py-16 transition-all duration-1000">
          {/* Subtle ring pulse */}
          <div className="relative flex items-center justify-center w-24 h-24">
            <div className="absolute w-20 h-20 rounded-full border border-zinc-800/40 animate-[voidPulse_4s_ease-in-out_infinite]" />
            <div className="absolute w-14 h-14 rounded-full border border-zinc-800/30 animate-[voidPulse_4s_ease-in-out_0.5s_infinite]" />
            <div className="absolute w-8 h-8 rounded-full border border-zinc-800/20 animate-[voidPulse_4s_ease-in-out_1s_infinite]" />
            <span className="relative w-3 h-3 rounded-full bg-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.3)]" />
          </div>
          <div className="text-center">
            <p className="text-sm font-mono text-zinc-500 uppercase tracking-[0.3em]">
              CHANNEL CLEAR
            </p>
            <p className="text-[10px] font-mono text-zinc-700 mt-2">
              No handshake required — all systems nominal
            </p>
          </div>
        </div>
      )}

      {/* ── Loading State ── */}
      {loading && (
        <div className="flex flex-col items-center gap-4 py-16">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-2 border-[#00A8FF]/20 animate-[spin_3s_linear_infinite]" />
            <div className="absolute inset-2 rounded-full border-2 border-t-[#6C47FF]/40 border-r-transparent border-b-transparent border-l-transparent animate-[spin_1.5s_linear_infinite]" />
          </div>
          <p className="text-[11px] font-mono text-zinc-500 animate-pulse uppercase tracking-[0.2em]">
            QUERYING XAMAN BUFFER
          </p>
        </div>
      )}

      {/* ── Active State (pending payloads) ── */}
      {hasPending && (
        <div className="w-full animate-[gatewayEnter_0.6s_ease-out]">
          {/* Breathing border container */}
          <div
            className="relative border rounded-lg p-6 transition-all duration-700
              border-[#00A8FF]/60
              shadow-[0_0_40px_rgba(0,168,255,0.15),0_0_80px_rgba(108,71,255,0.08)]
              animate-[gatewayBreathe_3s_ease-in-out_infinite]"
          >
            {/* Ambient glow orbs behind the card */}
            <div className="absolute -inset-4 pointer-events-none overflow-hidden rounded-xl opacity-30">
              <div className="absolute top-0 left-1/4 w-32 h-32 bg-[#00A8FF]/20 rounded-full blur-3xl animate-[orbDrift_6s_ease-in-out_infinite]" />
              <div className="absolute bottom-0 right-1/4 w-40 h-40 bg-[#6C47FF]/15 rounded-full blur-3xl animate-[orbDrift_6s_ease-in-out_2s_infinite]" />
            </div>

            {/* Header */}
            <div className="relative flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <span className="relative flex items-center justify-center w-5 h-5">
                  <span className="absolute w-4 h-4 rounded-full bg-[#00A8FF]/20 animate-[radarPing_2s_ease-out_infinite]" />
                  <span className="absolute w-3 h-3 rounded-full bg-[#00A8FF]/25 animate-[radarPing_2s_ease-out_0.6s_infinite]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00A8FF] shadow-[0_0_10px_rgba(0,168,255,0.7)] animate-pulse" />
                </span>
                <h2 className="text-sm font-mono uppercase tracking-[0.25em] text-[#00A8FF]">
                  Gateway Window
                </h2>
              </div>
              <span className="text-[10px] font-mono text-[#6C47FF] uppercase tracking-[0.2em] animate-pulse">
                AWAITING SIGNATURE
              </span>
            </div>

            {/* Subtitle */}
            <p className="relative text-[10px] font-mono text-zinc-500 mb-4 uppercase tracking-wider">
              Pending Xaman Signing Payloads
            </p>

            {/* Payload cards */}
            <div className="relative space-y-3">
              {payloads
                .filter((p) => p.status === 'PENDING_SIGNATURE')
                .map((p) => (
                  <div
                    key={p.id}
                    className="border border-[#00A8FF]/40 bg-[#0a0c16]/90 rounded-md p-4
                      shadow-[0_0_20px_rgba(0,168,255,0.08)]
                      transition-all duration-500 hover:border-[#00A8FF]/70 hover:shadow-[0_0_30px_rgba(0,168,255,0.15)]"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-zinc-200 font-bold">
                          {p.asset}
                        </span>
                        <span className="text-[10px] text-[#6C47FF]">→</span>
                        <span className="text-xs font-mono text-zinc-200 font-bold">
                          {p.targetAsset}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-sm bg-[#00A8FF]/15 text-[#00A8FF]">
                        PENDING SIGNATURE
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-zinc-500 mb-2">
                      {p.description}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-zinc-400">
                        {p.amount}
                      </span>
                      <span className="text-[9px] font-mono text-zinc-600">
                        {new Date(p.createdAt).toLocaleTimeString('en-US', {
                          hour12: false,
                        })}
                      </span>
                    </div>
                  </div>
                ))}
            </div>

            {/* Also show recently signed/rejected below */}
            {payloads.filter((p) => p.status !== 'PENDING_SIGNATURE').length >
              0 && (
              <div className="relative mt-5 pt-4 border-t border-zinc-800/50">
                <p className="text-[9px] font-mono text-zinc-600 uppercase tracking-wider mb-2">
                  Recent Activity
                </p>
                <div className="space-y-1.5">
                  {payloads
                    .filter((p) => p.status !== 'PENDING_SIGNATURE')
                    .slice(0, 3)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between text-[10px] font-mono"
                      >
                        <span className="text-zinc-500">
                          {p.asset} → {p.targetAsset}
                        </span>
                        <span
                          className={`uppercase tracking-wider text-[9px] ${
                            p.status === 'SIGNED'
                              ? 'text-emerald-500'
                              : p.status === 'REJECTED'
                              ? 'text-red-400'
                              : 'text-zinc-600'
                          }`}
                        >
                          {p.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Scan-line effect */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg">
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#00A8FF]/25 to-transparent animate-[scanLine_3s_linear_infinite]" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * MechanicalToggle — Tactile switch for rule enable/disable.
 */
function MechanicalToggle({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: () => void
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onChange()
      }}
      className={`
        relative w-10 h-5 rounded-full transition-all duration-300 border
        ${
          enabled
            ? 'bg-emerald-950/80 border-emerald-700/60 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
            : 'bg-zinc-800 border-zinc-700/50'
        }
      `}
      aria-label={enabled ? 'Disable rule' : 'Enable rule'}
    >
      <span
        className={`
          absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all duration-300
          ${
            enabled
              ? 'left-[22px] bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]'
              : 'left-[2px] bg-zinc-500'
          }
        `}
      />
    </button>
  )
}

/**
 * PerimeterHUD — Edge-mounted telemetry frame.
 * Houses rule monitors, global mute, and historical log at screen edges
 * using desaturated blue-grey palette per concept.md.
 */
function PerimeterHUD({
  rules,
  logEntries,
  loading,
  onToggle,
  muteState,
  onMuteToggle,
}: {
  rules: AlertRule[]
  logEntries: TelemetryLogEntry[]
  loading: boolean
  onToggle: (id: string, enabled: boolean) => void
  muteState: MuteState | null
  onMuteToggle: () => void
}) {
  const [expandedRule, setExpandedRule] = useState<string | null>(null)
  const [logExpanded, setLogExpanded] = useState(false)

  return (
    <>
      {/* ── Top-Right: Global Mute ── */}
      <div className="fixed top-6 right-6 z-30">
        <div
          className="border rounded-md p-3 backdrop-blur-sm transition-all duration-500
            bg-[#0a0c16]/85 border-zinc-800/50"
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full transition-all duration-500 ${
                muteState?.muted
                  ? 'bg-amber-500/80 shadow-[0_0_6px_rgba(245,158,11,0.4)]'
                  : 'bg-emerald-500/80 shadow-[0_0_6px_rgba(16,185,129,0.4)]'
              }`}
            />
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-[0.15em]">
              Global Mute
            </span>
            <button
              onClick={onMuteToggle}
              className={`
                text-[9px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-sm
                transition-all duration-300 border
                ${
                  muteState?.muted
                    ? 'bg-amber-950/50 text-amber-400/80 border-amber-900/40'
                    : 'bg-emerald-950/50 text-emerald-400/80 border-emerald-900/40'
                }
              `}
            >
              {muteState?.muted ? 'MUTED' : 'UNMUTED'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Left Edge: Active Rule Monitors ── */}
      <div className="fixed left-6 top-1/2 -translate-y-1/2 z-30 w-64 max-h-[60vh] overflow-y-auto custom-scrollbar">
        <div
          className="border rounded-md p-4 backdrop-blur-sm
            bg-[#0a0c16]/85 border-zinc-800/40"
        >
          <h3 className="text-[9px] font-mono text-zinc-500 uppercase tracking-[0.2em] mb-3">
            Active Rule Monitors
          </h3>

          {loading ? (
            <p className="text-[10px] font-mono text-zinc-600 animate-pulse">
              [LOADING...]
            </p>
          ) : rules.length === 0 ? (
            <p className="text-[10px] font-mono text-zinc-700">
              NO RULES CONFIGURED
            </p>
          ) : (
            <div className="space-y-1.5">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="border border-zinc-800/40 bg-zinc-900/20 rounded-sm p-2.5
                    hover:border-zinc-700/50 transition-colors cursor-pointer"
                  onClick={() =>
                    setExpandedRule(expandedRule === rule.id ? null : rule.id)
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {/* Radar-sweep pulse indicator */}
                      <span className="relative flex items-center justify-center w-4 h-4 shrink-0">
                        {rule.enabled && rule.status === 'ACTIVE' ? (
                          <>
                            <span className="absolute w-3 h-3 rounded-full bg-emerald-500/15 animate-[radarPing_2s_ease-out_infinite]" />
                            <span className="absolute w-2 h-2 rounded-full bg-emerald-500/20 animate-[radarPing_2s_ease-out_0.5s_infinite]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/70 shadow-[0_0_4px_rgba(16,185,129,0.4)]" />
                          </>
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                        )}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 truncate">
                        {rule.name}
                      </span>
                    </div>
                    <MechanicalToggle
                      enabled={rule.enabled}
                      onChange={() => onToggle(rule.id, !rule.enabled)}
                    />
                  </div>

                  {expandedRule === rule.id && (
                    <div className="mt-2 pt-2 border-t border-zinc-800/40">
                      <p className="text-[9px] font-mono text-zinc-500 leading-relaxed">
                        {rule.description}
                      </p>
                      {rule.lastFiredAt && (
                        <p className="text-[8px] font-mono text-zinc-600 mt-1">
                          LAST FIRED:{' '}
                          {new Date(rule.lastFiredAt).toLocaleString('en-US', {
                            hour12: false,
                          })}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom Edge: Historical Telemetry Log ── */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-30 transition-all duration-500 ${
          logExpanded ? 'h-64' : 'h-8'
        }`}
      >
        <div
          className="h-full border-t border-zinc-800/40 backdrop-blur-sm
            bg-[#0a0c16]/90"
        >
          {/* Collapse/expand handle */}
          <button
            onClick={() => setLogExpanded(!logExpanded)}
            className="w-full h-8 flex items-center justify-between px-4
              hover:bg-zinc-900/30 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
              <span className="text-[9px] font-mono text-zinc-500 uppercase tracking-[0.15em]">
                Historical Alert Log
              </span>
              <span className="text-[8px] font-mono text-zinc-700">
                ({logEntries.length} entries)
              </span>
            </div>
            <span className="text-[9px] font-mono text-zinc-600">
              {logExpanded ? '▼ COLLAPSE' : '▲ EXPAND'}
            </span>
          </button>

          {/* Log content */}
          {logExpanded && (
            <div className="h-[calc(100%-2rem)] overflow-y-auto custom-scrollbar px-4 pb-2">
              {loading ? (
                <p className="text-[10px] font-mono text-zinc-600 animate-pulse py-2">
                  [STREAMING TELEMETRY...]
                </p>
              ) : logEntries.length === 0 ? (
                <p className="text-[10px] font-mono text-zinc-700 py-2">
                  NO HISTORICAL ENTRIES
                </p>
              ) : (
                <div className="space-y-0">
                  {/* Column headers */}
                  <div className="flex items-center gap-3 py-1.5 border-b border-zinc-800/30 text-[8px] font-mono text-zinc-600 uppercase tracking-wider sticky top-0 bg-[#0a0c16]/95">
                    <span className="w-16 shrink-0">Time</span>
                    <span className="w-28 shrink-0">Rule</span>
                    <span className="w-16 shrink-0">Value</span>
                    <span className="w-14 shrink-0">Status</span>
                    <span className="flex-1 truncate">Message</span>
                  </div>
                  {logEntries.slice(0, logExpanded ? 200 : 5).map((entry, i) => (
                    <div
                      key={`${entry.timestamp}-${i}`}
                      className="flex items-center gap-3 py-1 border-b border-zinc-900/30 text-[9px] font-mono"
                    >
                      <span className="text-zinc-600 shrink-0 w-16">
                        {entry.timestamp
                          ? new Date(entry.timestamp).toLocaleTimeString(
                              'en-US',
                              { hour12: false }
                            )
                          : '--:--:--'}
                      </span>
                      <span className="text-zinc-500 shrink-0 w-28 truncate">
                        {entry.ruleName}
                      </span>
                      <span className="text-zinc-600 shrink-0 w-16 truncate">
                        {entry.triggerValue}
                      </span>
                      <span
                        className={`shrink-0 w-14 uppercase tracking-wider text-[8px] ${
                          entry.status === 'FIRED'
                            ? 'text-red-400/70'
                            : entry.status === 'MUTED'
                            ? 'text-amber-400/60'
                            : entry.status === 'IGNORED'
                            ? 'text-zinc-600'
                            : 'text-zinc-500'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <span className="text-zinc-600 flex-1 truncate">
                        {entry.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// ─────────────────────────────────────
// Main Page
// ─────────────────────────────────────
export default function CommsPage() {
  const [rules, setRules] = useState<AlertRule[]>([])
  const [logEntries, setLogEntries] = useState<TelemetryLogEntry[]>([])
  const [pendingPayloads, setPendingPayloads] = useState<PendingPayload[]>([])
  const [muteState, setMuteState] = useState<MuteState | null>(null)
  const [loading, setLoading] = useState(true)
  const [payloadLoading, setPayloadLoading] = useState(true)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const payloadPollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const hasPending = pendingPayloads.some(
    (p) => p.status === 'PENDING_SIGNATURE'
  )

  // ── Fetch rules from /api/comms/rules ──
  const fetchRules = useCallback(async () => {
    try {
      const res = await fetch('/api/comms/rules', {
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) return
      const data = await res.json()
      if (data.rules && Array.isArray(data.rules)) {
        setRules(data.rules)
      }
    } catch {
      // silent — keep stale data
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Fetch telemetry log from QuestDB ──
  const fetchTelemetryLog = useCallback(async () => {
    try {
      const res = await fetch('/api/comms/telemetry-log', {
        signal: AbortSignal.timeout(10000),
      })
      if (!res.ok) return
      const data = await res.json()
      if (data.entries && Array.isArray(data.entries)) {
        setLogEntries(data.entries)
      }
    } catch {
      // silent — QuestDB may be offline
    }
  }, [])

  // ── Fetch pending Xaman payloads (5-second poll) ──
  const fetchPendingPayloads = useCallback(async () => {
    try {
      const res = await fetch('/api/xaman/pending', {
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) return
      const data = await res.json()
      setPendingPayloads(data.pending || [])
    } catch {
      // silent
    } finally {
      setPayloadLoading(false)
    }
  }, [])

  // ── Fetch mute state ──
  const fetchMuteState = useCallback(async () => {
    try {
      const res = await fetch('/api/comms/mute-status', {
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) return
      const data = await res.json()
      setMuteState({
        muted: data.muted ?? false,
        mutedAt: data.mutedAt ?? null,
        mutedBy: data.mutedBy ?? null,
      })
    } catch {
      // silent
    }
  }, [])

  // ── Toggle rule enabled/disabled ──
  const toggleRule = useCallback(async (id: string, enabled: boolean) => {
    // Optimistic update
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled } : r))
    )
    try {
      await fetch('/api/comms/toggle-rule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled }),
        signal: AbortSignal.timeout(5000),
      })
    } catch {
      // Revert on failure
      setRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, enabled: !enabled } : r))
      )
    }
  }, [])

  // ── Toggle global mute ──
  const toggleMute = useCallback(async () => {
    const newMuted = !muteState?.muted
    // Optimistic update
    setMuteState((prev) =>
      prev
        ? {
            ...prev,
            muted: newMuted,
            mutedAt: newMuted ? new Date().toISOString() : null,
          }
        : {
            muted: newMuted,
            mutedAt: newMuted ? new Date().toISOString() : null,
            mutedBy: 'operator',
          }
    )
    try {
      await fetch('/api/comms/mute-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ muted: newMuted }),
        signal: AbortSignal.timeout(5000),
      })
    } catch {
      // Revert on failure
      setMuteState((prev) =>
        prev
          ? { ...prev, muted: !newMuted }
          : { muted: false, mutedAt: null, mutedBy: null }
      )
    }
  }, [muteState])

  // ── Polling ──
  useEffect(() => {
    // Initial fetch
    fetchRules()
    fetchTelemetryLog()
    fetchPendingPayloads()
    fetchMuteState()

    // 15-second poll for rules, telemetry log, and mute state
    pollRef.current = setInterval(() => {
      fetchRules()
      fetchTelemetryLog()
      fetchMuteState()
    }, 15_000)

    // 5-second poll for pending payloads (Gateway Window)
    payloadPollRef.current = setInterval(() => {
      fetchPendingPayloads()
    }, 5_000)

    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
      if (payloadPollRef.current) clearInterval(payloadPollRef.current)
    }
  }, [fetchRules, fetchTelemetryLog, fetchPendingPayloads, fetchMuteState])

  // ── Render ──
  return (
    <div className="relative min-h-screen bg-[#06080f] text-zinc-200 overflow-hidden">
      {/* ── Ambient background grid (very subtle) ── */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.025]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(108,71,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(108,71,255,0.2) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
        }}
      />

      {/* ── Top-Left: Page label ── */}
      <div className="fixed top-6 left-6 z-30 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-mono text-[#6C47FF]/60 uppercase tracking-[0.25em]">
            System
          </span>
          <span className="w-px h-3 bg-zinc-800" />
          <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-[0.25em]">
            Comms
          </span>
        </div>
        <h1 className="text-lg font-bold font-mono tracking-tight text-zinc-300 mt-0.5">
          COMMS_
          <span className="text-[#6C47FF]/80">BRIDGE</span>
        </h1>
      </div>

      {/* ── Center Zone: Gateway Window ── */}
      <div
        className={`
          absolute inset-0 flex items-center justify-center z-20 px-6
          transition-all duration-1000
          ${hasPending ? 'scale-100 opacity-100' : 'scale-100 opacity-100'}
        `}
      >
        <GatewayWindow
          payloads={pendingPayloads}
          loading={payloadLoading}
        />
      </div>

      {/* ── Perimeter HUD: Rules, Mute, Telemetry Log ── */}
      <PerimeterHUD
        rules={rules}
        logEntries={logEntries}
        loading={loading}
        onToggle={toggleRule}
        muteState={muteState}
        onMuteToggle={toggleMute}
      />

      {/* ── Global keyframe styles ── */}
      <style jsx global>{`
        @keyframes scanLine {
          0% {
            transform: translateY(-100%);
          }
          100% {
            transform: translateY(600px);
          }
        }
        @keyframes gatewayBreathe {
          0%,
          100% {
            border-color: rgba(0, 168, 255, 0.45);
            box-shadow: 0 0 30px rgba(0, 168, 255, 0.1),
              0 0 60px rgba(108, 71, 255, 0.05);
          }
          50% {
            border-color: rgba(0, 168, 255, 0.75);
            box-shadow: 0 0 50px rgba(0, 168, 255, 0.2),
              0 0 100px rgba(108, 71, 255, 0.12);
          }
        }
        @keyframes gatewayEnter {
          0% {
            opacity: 0;
            transform: scale(0.95);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes radarPing {
          0% {
            transform: scale(0.5);
            opacity: 0.7;
          }
          100% {
            transform: scale(2.8);
            opacity: 0;
          }
        }
        @keyframes voidPulse {
          0%,
          100% {
            transform: scale(1);
            opacity: 0.5;
          }
          50% {
            transform: scale(1.15);
            opacity: 0.2;
          }
        }
        @keyframes orbDrift {
          0%,
          100% {
            transform: translate(0, 0) scale(1);
          }
          33% {
            transform: translate(10px, -8px) scale(1.1);
          }
          66% {
            transform: translate(-6px, 4px) scale(0.9);
          }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #27272a;
          border-radius: 2px;
        }
      `}</style>
    </div>
  )
}