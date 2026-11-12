'use client'

import { useState, useCallback, useMemo } from 'react'
import StellarCanvas, { type StellarNode, type StellarTracer } from '@/components/StellarCanvas'
import { MATRIX_THEME } from '@/components/StellarThemes'
import LiveTape from '@/components/LiveTape'
import TopGrid from '@/components/TopGrid'
import { useMatrixData, type MatrixNode, type TransactionTracer } from '@/hooks/useMatrixData'
import { getCurrencyColor } from '@/utils/currencyColor'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type OverlayPanel = 'stats' | 'tape' | 'topgrid' | 'nodeDetail' | null

// ─────────────────────────────────────────────────────────────────────────────
// Data Mappers: MatrixNode → StellarNode, TransactionTracer → StellarTracer
// ─────────────────────────────────────────────────────────────────────────────

function toStellarNode(node: MatrixNode): StellarNode {
  return {
    id: node.id,
    position: node.position,
    category: node.category,
    value: node.xrpEquivalent ?? 0,
    color: getCurrencyColor(node.asset),
    label: node.asset,
    metadata: {
      asset: node.asset,
      issuer: node.issuer,
      balance: node.balance,
      coreCapital: node.coreCapital,
      sidelinedCapital: node.sidelinedCapital,
      splitRatio: node.splitRatio,
      velocity: node.velocity,
      velocityDirection: node.velocityDirection,
    },
  }
}

function toStellarTracers(
  tracers: TransactionTracer[],
  nodeMap: Map<string, MatrixNode>,
): StellarTracer[] {
  return tracers.map((t) => {
    const fromNode = nodeMap.get(t.fromAsset)
    const toNode = nodeMap.get(t.toAsset)
    return {
      id: t.id,
      from: fromNode?.position ?? [0, -2, 0],
      to: toNode?.position ?? [0, 0, 0],
      color: t.color === 'emerald' ? '#10b981' : t.color === 'red' ? '#ef4444' : '#f59e0b',
      speed: t.type === 'multi-hop' ? 2.5 : 1.5,
    }
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

/** Translucent overlay panel container */
function OverlayContainer({
  title,
  children,
  position,
  onClose,
}: {
  title: string
  children: React.ReactNode
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center'
  onClose: () => void
}) {
  const posClasses: Record<string, string> = {
    'top-left': 'top-4 left-4',
    'top-right': 'top-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'center': 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
  }

  return (
    <div
      className={`absolute z-20 ${posClasses[position]} max-w-sm w-full animate-in fade-in slide-in-from-bottom-2 duration-300`}
    >
      <div className="bg-slate-950/85 backdrop-blur-xl border border-slate-700/50 rounded-xl shadow-2xl shadow-cyan-500/5 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/50">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-lg shadow-cyan-400/50" />
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-300">
              {title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 transition-colors text-lg leading-none"
          >
            ×
          </button>
        </div>
        {/* Body */}
        <div className="p-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  )
}

/** Ecosystem stats panel */
function StatsPanel({ nodes }: { nodes: MatrixNode[] }) {
  const stats = useMemo(() => {
    const volcanic = nodes.filter((n) => n.category === 'volcanic')
    const stratus = nodes.filter((n) => n.category === 'stratus')
    const isolated = nodes.filter((n) => n.category === 'isolated')
    const totalXrpEq = nodes.reduce((sum, n) => sum + (n.xrpEquivalent || 0), 0)

    return {
      totalNodes: nodes.length,
      volcanicCount: volcanic.length,
      stratusCount: stratus.length,
      isolatedCount: isolated.length,
      totalXrpEquivalent: totalXrpEq,
      avgVolcanicVelocity: volcanic.length > 0
        ? volcanic.reduce((s, n) => s + (n.velocity || 0), 0) / volcanic.length
        : 0,
    }
  }, [nodes])

  return (
    <div className="space-y-3">
      {/* Total Value */}
      <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-800/30">
        <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">
          Ecosystem Value
        </div>
        <div className="text-xl font-mono font-bold text-cyan-300">
          {stats.totalXrpEquivalent.toLocaleString(undefined, { maximumFractionDigits: 0 })} XRP
        </div>
      </div>

      {/* Node Distribution */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-900/60 rounded-lg p-2 border border-slate-800/30 text-center">
          <div className="text-[10px] uppercase tracking-wider text-orange-400/70 mb-0.5">Volcanic</div>
          <div className="text-lg font-mono font-bold text-orange-400">{stats.volcanicCount}</div>
        </div>
        <div className="bg-slate-900/60 rounded-lg p-2 border border-slate-800/30 text-center">
          <div className="text-[10px] uppercase tracking-wider text-cyan-400/70 mb-0.5">Stratus</div>
          <div className="text-lg font-mono font-bold text-cyan-400">{stats.stratusCount}</div>
        </div>
        <div className="bg-slate-900/60 rounded-lg p-2 border border-slate-800/30 text-center">
          <div className="text-[10px] uppercase tracking-wider text-violet-400/70 mb-0.5">Isolated</div>
          <div className="text-lg font-mono font-bold text-violet-400">{stats.isolatedCount}</div>
        </div>
      </div>

      {/* Avg Volcanic Heat */}
      <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-800/30">
        <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">
          Avg Volcanic Velocity
        </div>
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(stats.avgVolcanicVelocity * 100, 100)}%` }}
            />
          </div>
          <span className="text-xs font-mono text-orange-300">
            {(stats.avgVolcanicVelocity * 100).toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  )
}

/** Node detail panel when a node is clicked */
function NodeDetailPanel({ node, onClose }: { node: MatrixNode; onClose: () => void }) {
  const categoryLabel =
    node.category === 'xrp_core' ? 'XRP Core'
    : node.category === 'volcanic' ? 'Volcanic Vent'
    : node.category === 'stratus' ? 'Stratus Pond'
    : 'Isolated Node'

  const categoryColor =
    node.category === 'xrp_core' ? 'text-sky-400'
    : node.category === 'volcanic' ? 'text-orange-400'
    : node.category === 'stratus' ? 'text-cyan-400'
    : 'text-violet-400'

  const categoryBg =
    node.category === 'xrp_core' ? 'bg-sky-500/10 border-sky-500/20'
    : node.category === 'volcanic' ? 'bg-orange-500/10 border-orange-500/20'
    : node.category === 'stratus' ? 'bg-cyan-500/10 border-cyan-500/20'
    : 'bg-violet-500/10 border-violet-500/20'

  return (
    <div className="space-y-3">
      {/* Asset Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-lg font-bold text-white border border-slate-700">
          {node.asset.charAt(0)}
        </div>
        <div>
          <div className="text-sm font-bold text-white">{node.asset}</div>
          <div className={`text-[10px] uppercase tracking-wider ${categoryColor}`}>
            {categoryLabel}
          </div>
        </div>
      </div>

      {/* Category Badge */}
      <div className={`rounded-lg p-3 border ${categoryBg}`}>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-slate-500 mb-0.5">XRP Equivalent</div>
            <div className="font-mono text-white">
              {(node.xrpEquivalent || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div>
            <div className="text-slate-500 mb-0.5">Velocity</div>
            <div className="font-mono text-white">
              {(node.velocity || 0).toFixed(3)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 mb-0.5">Core Capital</div>
            <div className="font-mono text-white">
              {(node.coreCapital || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div>
            <div className="text-slate-500 mb-0.5">Sidelined</div>
            <div className="font-mono text-white">
              {(node.sidelinedCapital || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
          </div>
        </div>
      </div>

      {/* Position in 3D */}
      <div className="bg-slate-900/60 rounded-lg p-3 border border-slate-800/30">
        <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-2">
          Spatial Coordinates
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-[10px] text-slate-600">X</div>
            <div className="font-mono text-xs text-slate-300">{node.position[0].toFixed(2)}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-600">Y</div>
            <div className="font-mono text-xs text-slate-300">{node.position[1].toFixed(2)}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-600">Z</div>
            <div className="font-mono text-xs text-slate-300">{node.position[2].toFixed(2)}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page Component
// ─────────────────────────────────────────────────────────────────────────────

export default function MatrixPage() {
  const { data, loading, error } = useMatrixData()
  const { nodes, tracers } = data
  const [activePanel, setActivePanel] = useState<OverlayPanel>(null)
  const [selectedNode, setSelectedNode] = useState<MatrixNode | null>(null)

  // Build a lookup map from asset name → MatrixNode for tracer position resolution
  const nodeByAsset = useMemo(() => {
    const map = new Map<string, MatrixNode>()
    nodes.forEach((n) => map.set(n.asset, n))
    return map
  }, [nodes])

  // Convert MatrixNode[] → StellarNode[]
  const stellarNodes = useMemo(() => nodes.map(toStellarNode), [nodes])

  // Convert TransactionTracer[] → StellarTracer[]
  const stellarTracers = useMemo(
    () => toStellarTracers(tracers, nodeByAsset),
    [tracers, nodeByAsset],
  )

  // Handle node click from the 3D scene — look up the original MatrixNode
  const handleNodeClick = useCallback(
    (stellarNode: StellarNode) => {
      const original = nodes.find((n) => n.id === stellarNode.id)
      if (original) {
        setSelectedNode(original)
        setActivePanel('nodeDetail')
      }
    },
    [nodes],
  )

  // Toggle a panel (close if already open)
  const togglePanel = useCallback((panel: OverlayPanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel))
  }, [])

  // Close all panels
  const closeAll = useCallback(() => {
    setActivePanel(null)
    setSelectedNode(null)
  }, [])

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950">
      {/* ── 3D Matrix Scene (Full Viewport Background) ──────────────────── */}
      <StellarCanvas
        nodes={stellarNodes}
        tracers={stellarTracers}
        theme={MATRIX_THEME}
        onNodeClick={handleNodeClick}
      />

      {/* ── Loading Overlay ─────────────────────────────────────────────── */}
      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
            <span className="text-xs text-slate-400 uppercase tracking-widest">
              Calibrating Matrix...
            </span>
          </div>
        </div>
      )}

      {/* ── Error Overlay ───────────────────────────────────────────────── */}
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-red-950/90 backdrop-blur-xl border border-red-800/50 rounded-lg px-4 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* ── Top Bar — Title & Controls ──────────────────────────────────── */}
      <div className="absolute top-0 left-0 right-0 z-10 pointer-events-none">
        <div className="flex items-center justify-between px-6 py-4">
          {/* Title */}
          <div className="pointer-events-auto">
            <h1 className="text-sm font-bold uppercase tracking-[0.3em] text-cyan-300/80">
              <span className="text-cyan-400">◈</span> Matrix Holodeck
            </h1>
            <p className="text-[10px] text-slate-600 tracking-widest mt-0.5">
              Bioluminescent Biome · Asset-to-Asset Mesh
            </p>
          </div>

          {/* Control Buttons */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={() => togglePanel('stats')}
              className={`px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-widest font-semibold border transition-all duration-200 ${
                activePanel === 'stats'
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 shadow-lg shadow-cyan-500/10'
                  : 'bg-slate-900/70 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300 backdrop-blur-sm'
              }`}
            >
              Stats
            </button>
            <button
              onClick={() => togglePanel('tape')}
              className={`px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-widest font-semibold border transition-all duration-200 ${
                activePanel === 'tape'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 shadow-lg shadow-emerald-500/10'
                  : 'bg-slate-900/70 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300 backdrop-blur-sm'
              }`}
            >
              Live Tape
            </button>
            <button
              onClick={() => togglePanel('topgrid')}
              className={`px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-widest font-semibold border transition-all duration-200 ${
                activePanel === 'topgrid'
                  ? 'bg-violet-500/20 border-violet-500/40 text-violet-300 shadow-lg shadow-violet-500/10'
                  : 'bg-slate-900/70 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:text-slate-300 backdrop-blur-sm'
              }`}
            >
              Top Grid
            </button>
          </div>
        </div>
      </div>

      {/* ── Overlay Panels ──────────────────────────────────────────────── */}
      {activePanel === 'stats' && (
        <OverlayContainer title="Ecosystem Stats" position="top-left" onClose={closeAll}>
          <StatsPanel nodes={nodes} />
        </OverlayContainer>
      )}

      {activePanel === 'tape' && (
        <OverlayContainer title="Live Transaction Tape" position="bottom-left" onClose={closeAll}>
          <LiveTape />
        </OverlayContainer>
      )}

      {activePanel === 'topgrid' && (
        <OverlayContainer title="Top Performing Pairs" position="top-right" onClose={closeAll}>
          <TopGrid />
        </OverlayContainer>
      )}

      {activePanel === 'nodeDetail' && selectedNode && (
        <OverlayContainer title={`Node: ${selectedNode.asset}`} position="center" onClose={closeAll}>
          <NodeDetailPanel node={selectedNode} onClose={closeAll} />
        </OverlayContainer>
      )}

      {/* ── Bottom Status Bar ───────────────────────────────────────────── */}
      <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
        <div className="flex items-center justify-between px-6 py-2 bg-slate-950/70 backdrop-blur-sm border-t border-slate-800/30">
          <div className="flex items-center gap-4 text-[10px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              {nodes.length} Nodes
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {tracers.length} Active Tracers
            </span>
          </div>
          <div className="text-[10px] text-slate-600 tracking-wider">
            Drag to orbit · Scroll to zoom · Click node for details
          </div>
        </div>
      </div>
    </div>
  )
}