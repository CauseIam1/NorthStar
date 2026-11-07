'use client'

import { useState } from 'react'

// GEV — God's Eye View: standalone Cesium tactical globe service (host :7004).
// The globe runs in its own container (compose service 'gev') and is embedded
// here full-bleed — the service owns the Cesium bundle + HUD so the Next app
// stays a thin window onto it.
const GEV_URL = 'http://192.168.50.51:7004'

export default function GevPage() {
  const [loaded, setLoaded] = useState(false)

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-zinc-950">
      {/* Command ribbon */}
      <div className="flex select-none items-center justify-between border-b border-cyan-500/10 bg-zinc-950 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[10px] tracking-[0.3em] text-cyan-300">
          <span className="drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]">GOD&apos;S EYE VIEW</span>
          <span className="text-zinc-600">{'// GEV-1 · TACTICAL GLOBE · :7004'}</span>
        </div>
        <a
          href={GEV_URL}
          target="_blank"
          rel="noreferrer"
          className="text-[10px] tracking-[0.2em] text-zinc-500 transition-colors hover:text-cyan-300"
        >
          STANDALONE ▸
        </a>
      </div>

      {/* Full-bleed globe */}
      <div className="relative min-h-0 flex-1">
        {!loaded && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-950">
            <div className="animate-pulse text-xs tracking-[0.35em] text-cyan-400">
              ESTABLISHING OVERWATCH…
            </div>
          </div>
        )}
        <iframe
          src={GEV_URL}
          title="GEV — God&apos;s Eye View"
          className="h-full w-full border-0 bg-zinc-950"
          onLoad={() => setLoaded(true)}
          allowFullScreen
        />
      </div>
    </div>
  )
}