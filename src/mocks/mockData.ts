// ─────────────────────────────────────────────────────────────────────────────
// Mock Data Payloads — strict frontend contract per mockpayloads.md
// Drop these into any component or hook for instant, typed state initialization.
// ─────────────────────────────────────────────────────────────────────────────

// ── Engine Parameters ───────────────────────────────────────────────────────

export interface EngineParamsPayload {
  engineParams: {
    slippageTolerance: number
    gasLimit: number
    routingPreference: 'OPTIMIZED_FEE' | 'OPTIMIZED_SPEED' | 'BALANCED'
  }
}

export const MOCK_ENGINE_PARAMS: EngineParamsPayload = {
  engineParams: {
    slippageTolerance: 0.5,
    gasLimit: 3_000_000,
    routingPreference: 'OPTIMIZED_FEE',
  },
}

// ── Guardrails ──────────────────────────────────────────────────────────────

export interface GuardrailRule {
  ruleId: string
  ruleName: string
  threshold: number
  isActive: boolean
}

export interface GuardrailsPayload {
  guardrails: GuardrailRule[]
}

export const MOCK_GUARDRAILS: GuardrailsPayload = {
  guardrails: [
    {
      ruleId: 'g_001',
      ruleName: 'MAX_POSITION_SIZE',
      threshold: 50_000,
      isActive: true,
    },
    {
      ruleId: 'g_002',
      ruleName: 'GLOBAL_STOP_LOSS',
      threshold: -5.0,
      isActive: true,
    },
    {
      ruleId: 'g_003',
      ruleName: 'DAILY_DRAWDOWN_LIMIT',
      threshold: -10.0,
      isActive: false,
    },
  ],
}

// ── Bot Metrics ─────────────────────────────────────────────────────────────

export interface BotMetricsPayload {
  botMetrics: {
    totalTrades: number
    successRate: number
    uptime: string // ISO-8601 timestamp
  }
}

export const MOCK_BOT_METRICS: BotMetricsPayload = {
  botMetrics: {
    totalTrades: 1432,
    successRate: 68.4,
    uptime: '2026-08-01T12:00:00Z',
  },
}

// ── Comms (Monitors + Telemetry Logs) ───────────────────────────────────────

export interface ActiveMonitor {
  monitorId: string
  status: 'RUNNING' | 'STANDBY' | 'STOPPED'
}

export interface TelemetryLogEntry {
  id: string
  timestamp: string // ISO-8601
  level: 'INFO' | 'WARN' | 'ERROR'
  message: string
}

export interface CommsPayload {
  comms: {
    activeMonitors: ActiveMonitor[]
    telemetryLogs: TelemetryLogEntry[]
  }
}

export const MOCK_COMMS: CommsPayload = {
  comms: {
    activeMonitors: [
      { monitorId: 'LIQUIDITY_SNIPER', status: 'RUNNING' },
      { monitorId: 'MEV_PROTECTION', status: 'RUNNING' },
      { monitorId: 'ORACLE_VERIFIER', status: 'STANDBY' },
    ],
    telemetryLogs: [
      {
        id: 'log_8492A',
        timestamp: '2026-08-03T19:01:12Z',
        level: 'INFO',
        message:
          'Engine initialization sequence complete. Web3 provider connected.',
      },
      {
        id: 'log_8492B',
        timestamp: '2026-08-03T19:01:45Z',
        level: 'WARN',
        message:
          'Elevated latency detected on primary RPC node. Monitoring.',
      },
      {
        id: 'log_8492C',
        timestamp: '2026-08-03T19:02:10Z',
        level: 'ERROR',
        message: 'Transaction reverted: INSUFFICIENT_OUTPUT_AMOUNT.',
      },
    ],
  },
}

// ── Aggregate convenience export ────────────────────────────────────────────

export interface AllMockPayloads {
  engineParams: EngineParamsPayload
  guardrails: GuardrailsPayload
  botMetrics: BotMetricsPayload
  comms: CommsPayload
}

export const ALL_MOCKS: AllMockPayloads = {
  engineParams: MOCK_ENGINE_PARAMS,
  guardrails: MOCK_GUARDRAILS,
  botMetrics: MOCK_BOT_METRICS,
  comms: MOCK_COMMS,
}