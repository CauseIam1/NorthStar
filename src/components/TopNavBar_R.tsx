'use client'

// ── Minimal TopNavBar ──────────────────────────────────────────────────────
// All dials, parameters, and execution controls have been routed to the
// LeftHudPanel and RightHudPanel to keep the central canvas breathable.
// This bar serves only as a system branding header.

export default function TopNavBar() {
  return (
    <div className="flex items-center justify-between px-4 py-1.5
                    border-b border-zinc-800/30 bg-zinc-950/90">
      {/* Left: System branding */}
      <div className="flex items-center gap-2">
        <div className="w-3 h-3 rounded-full bg-cyan-400
                        shadow-[0_0_6px_rgba(34,211,238,0.5)] animate-pulse" />
        <span className="text-[18px] font-mono text-cyan-400/80
                         tracking-[0.15em] uppercase">
          TRADING BOT ENGINE
        </span>
        {/* Divider — its own dimmer span (2026-11-12 operator ruling),
            carbon-copied from the StatusBar divider family
            (text-gray-700 text-base) instead of an inline pipe inside the
            cyan label text. */}
        <span className="text-gray-700 text-base">|</span>
        <span className="text-[18px] font-mono text-cyan-400/80
                         tracking-[0.15em] uppercase">
          MYXRPL BOT ENGINE
        </span>
      </div>

      {/* Right: minimal status indicator */}
      <div className="flex items-center gap-2">
        <span className="text-[16px] font-mono text-zinc-600 tracking-wider">
          BIOLUMINESCENT POND & MANUAL SWAP NODES
        </span>
        <div className="w-3 h-3 rounded-full bg-emerald-500/60
                        shadow-[0_0_6px_rgba(16,185,129,0.3)] animate-pulse" />
      </div>
    </div>
  )
}