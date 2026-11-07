'use client'

import { useRef, useMemo, useState, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  OrbitControls,
  Text,
  Sphere,
  Ring,
  Line,
  Html,
  Environment,
} from '@react-three/drei'
import * as THREE from 'three'
import { getCurrencyColor, getCurrencyGlowColor } from '@/utils/currencyColor'

// ── Types ──────────────────────────────────────────────────────────────────

interface AssetNode {
  id: string
  label: string
  valueInXrp: number
  poolDepthXrp: number
  isIndexed: boolean
  tradeCount: number
  totalProfit: number
  profitAsset: string
}

interface XrplGravityWellProps {
  assets: AssetNode[]
  totalPortfolioValueXrp: number
  coreAllocation: number // e.g. 0.80
  rotationalAllocation: number // e.g. 0.20
  engineState: 'WARMING_UP' | 'ACTIVE_IDLE' | 'EXECUTING'
  engineTicksCollected: number
  onAssetClick?: (assetId: string | null) => void
}

// ── Constants ──────────────────────────────────────────────────────────────

const XRP_NODE_COLOR = getCurrencyColor('XRP') // Canonical XRP Blue #00A8FF
const XRP_GLOW_COLOR = getCurrencyGlowColor('XRP')
const CORE_RING_COLOR = '#10b981' // emerald-500 (structural)
const SIDELINE_RING_COLOR = '#06b6d4' // cyan-500 (structural)
const SATELLITE_UNINDEXED_COLOR = '#ef4444' // red-500 (status indicator)
const SATELLITE_SHALLOW_COLOR = '#f97316' // orange-500 (status indicator)
const GRID_COLOR = '#27272a' // zinc-800 (structural)
const BG_COLOR = '#09090b' // zinc-950 (structural)

// ── Orbital Ring Component ─────────────────────────────────────────────────

function OrbitalRing({
  radius,
  color,
  opacity,
  rotationSpeed,
  segments = 128,
}: {
  radius: number
  color: string
  opacity: number
  rotationSpeed: number
  segments?: number
}) {
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * rotationSpeed
    }
  })

  const points = useMemo(() => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0))
    }
    return pts
  }, [radius, segments])

  return (
    <Line
      points={points}
      color={color}
      lineWidth={0.5}
      transparent
      opacity={opacity}
      depthWrite={false}
    />
  )
}

// ── Particle Ring (ambient micro-data plankton) ────────────────────────────

function ParticleRing({
  radius,
  count = 60,
  color,
  speed = 0.15,
}: {
  radius: number
  count?: number
  color: string
  speed?: number
}) {
  const meshRef = useRef<THREE.Points>(null)

  const { positions, velocities } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3
      const r = radius + (Math.random() - 0.5) * 0.4
      pos[i * 3] = Math.cos(angle) * r
      pos[i * 3 + 1] = Math.sin(angle) * r
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.3
      vel[i] = 0.3 + Math.random() * 0.7
    }
    return { positions: pos, velocities: vel }
  }, [radius, count])

  useFrame((_, delta) => {
    if (!meshRef.current) return
    const pos = meshRef.current.geometry.attributes.position.array as Float32Array
    for (let i = 0; i < count; i++) {
      const idx = i * 3
      const x = pos[idx]
      const y = pos[idx + 1]
      const currentAngle = Math.atan2(y, x)
      const newAngle = currentAngle + delta * speed * velocities[i]
      const r = Math.sqrt(x * x + y * y)
      pos[idx] = Math.cos(newAngle) * r
      pos[idx + 1] = Math.sin(newAngle) * r
    }
    meshRef.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.06}
        transparent
        opacity={0.4}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

// ── Central XRP Gravity Well ───────────────────────────────────────────────

function XrpGravityWellNode({
  scale,
  engineState,
}: {
  scale: number
  engineState: string
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.Mesh>(null)

  // Breathing animation for ACTIVE_IDLE
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const breathe = engineState === 'ACTIVE_IDLE'
      ? 1 + Math.sin(t * 0.8) * 0.08
      : engineState === 'EXECUTING'
        ? 1 + Math.sin(t * 3) * 0.04
        : 1

    if (meshRef.current) {
      meshRef.current.scale.setScalar(scale * breathe)
    }
    if (glowRef.current) {
      const glowBreathe = engineState === 'ACTIVE_IDLE'
        ? 0.25 + Math.sin(t * 0.8) * 0.1
        : engineState === 'EXECUTING'
          ? 0.4 + Math.sin(t * 3) * 0.15
          : 0.2
      ;(glowRef.current.material as THREE.MeshBasicMaterial).opacity = glowBreathe
    }
  })

  return (
    <group>
      {/* Outer glow */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[1.35, 64, 64]} />
        <meshBasicMaterial
          color={XRP_GLOW_COLOR}
          transparent
          opacity={0.25}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {/* Main sphere */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial
          color={XRP_NODE_COLOR}
          emissive={XRP_GLOW_COLOR}
          emissiveIntensity={0.6}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
      {/* Inner bright core */}
      <mesh>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.15}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

// ── Satellite Asset Node ───────────────────────────────────────────────────

function SatelliteNode({
  position,
  scale,
  label,
  isIndexed,
  poolDepthXrp,
  tradeCount,
  totalProfit,
  profitAsset,
  onClick,
}: {
  position: [number, number, number]
  scale: number
  label: string
  isIndexed: boolean
  poolDepthXrp: number
  tradeCount: number
  totalProfit: number
  profitAsset: string
  onClick: () => void
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const [hovered, setHovered] = useState(false)

  const assetColor = getCurrencyColor(label)
  const color = !isIndexed
    ? SATELLITE_UNINDEXED_COLOR
    : poolDepthXrp < 100
      ? SATELLITE_SHALLOW_COLOR
      : assetColor

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const t = clock.getElapsedTime()
      meshRef.current.position.y = position[1] + Math.sin(t * 1.2 + position[0]) * 0.15
    }
  })

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={onClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[scale, 32, 32]} />
        <meshStandardMaterial
          color={hovered ? '#ffffff' : color}
          emissive={color}
          emissiveIntensity={hovered ? 0.8 : 0.3}
          roughness={0.3}
          metalness={0.2}
        />
      </mesh>
      {/* Label */}
      <Text
        position={[0, scale + 0.4, 0]}
        fontSize={0.25}
        color="#a1a1aa"
        anchorX="center"
        anchorY="middle"
        font="/fonts/GeistMono-Regular.woff2"
      >
        {label}
      </Text>
      {/* Depth indicator ring */}
      <Ring
        args={[scale + 0.15, scale + 0.22, 64]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.3}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </Ring>
      {/* Hover tooltip */}
      {hovered && (
        <Html position={[0, scale + 0.9, 0]} center style={{ pointerEvents: 'none' }}>
          <div className="bg-zinc-950/95 border border-zinc-700 rounded px-3 py-2 text-[10px] font-mono whitespace-nowrap shadow-xl backdrop-blur-sm">
            <div className="text-amber-400 font-bold text-xs mb-1">{label}</div>
            <div className="text-zinc-400">
              Depth: <span className="text-cyan-400">{poolDepthXrp.toFixed(1)} XRP</span>
            </div>
            <div className="text-zinc-400">
              Sweeps: <span className="text-zinc-300">{tradeCount}</span>
            </div>
            {totalProfit !== 0 && (
              <div className={totalProfit > 0 ? 'text-emerald-400' : 'text-red-400'}>
                P/L: {totalProfit > 0 ? '+' : ''}{totalProfit.toFixed(4)} {profitAsset}
              </div>
            )}
            {!isIndexed && (
              <div className="text-red-400 text-[9px] mt-0.5">⚠ UNINDEXED (0.25x clamp)</div>
            )}
          </div>
        </Html>
      )}
    </group>
  )
}

// ── Background Grid ─────────────────────────────────────────────────────────

function BackgroundGrid() {
  const gridRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (gridRef.current) {
      gridRef.current.rotation.z += delta * 0.02
    }
  })

  const gridLines = useMemo(() => {
    const lines: { points: THREE.Vector3[]; color: string }[] = []
    const size = 12
    const step = 1.5
    for (let i = -size; i <= size; i += step) {
      lines.push({
        points: [new THREE.Vector3(i, -size, -0.5), new THREE.Vector3(i, size, -0.5)],
        color: GRID_COLOR,
      })
      lines.push({
        points: [new THREE.Vector3(-size, i, -0.5), new THREE.Vector3(size, i, -0.5)],
        color: GRID_COLOR,
      })
    }
    return lines
  }, [])

  return (
    <group ref={gridRef}>
      {gridLines.map((line, i) => (
        <Line
          key={i}
          points={line.points}
          color={line.color}
          lineWidth={0.3}
          transparent
          opacity={0.15}
          depthWrite={false}
        />
      ))}
    </group>
  )
}

// ── Engine State Badge ─────────────────────────────────────────────────────

function EngineStateBadge({
  state,
  ticks,
}: {
  state: string
  ticks: number
}) {
  const stateColor =
    state === 'EXECUTING'
      ? '#10b981'
      : state === 'ACTIVE_IDLE'
        ? '#22d3ee'
        : '#f59e0b'

  return (
    <Html position={[0, -5.5, 0]} center style={{ pointerEvents: 'none' }}>
      <div className="flex items-center gap-3 bg-zinc-950/80 border border-zinc-800 rounded-full px-4 py-1.5 backdrop-blur-sm">
        <span
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ backgroundColor: stateColor }}
        />
        <span className="text-[10px] text-zinc-400 font-mono tracking-widest uppercase">
          {state.replace(/_/g, ' ')}
        </span>
        <span className="text-[9px] text-zinc-600 font-mono">
          TICKS: {ticks}/10
        </span>
      </div>
    </Html>
  )
}

// ── Capital Partition Legend ───────────────────────────────────────────────

function CapitalPartitionLegend({
  coreAllocation,
  rotationalAllocation,
}: {
  coreAllocation: number
  rotationalAllocation: number
}) {
  return (
    <Html position={[5.5, 4.5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-2 text-[9px] font-mono backdrop-blur-sm">
        <div className="text-zinc-500 uppercase tracking-wider mb-1.5">Capital Partition</div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-zinc-400">Core War Chest</span>
          <span className="text-emerald-400 font-bold">{(coreAllocation * 100).toFixed(0)}%</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-500" />
          <span className="text-zinc-400">Rotational Sideline</span>
          <span className="text-cyan-400 font-bold">{(rotationalAllocation * 100).toFixed(0)}%</span>
        </div>
      </div>
    </Html>
  )
}

// ── Total Portfolio Value HUD ──────────────────────────────────────────────

function PortfolioValueHud({ valueXrp }: { valueXrp: number }) {
  return (
    <Html position={[-5.5, 4.5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-2 text-[9px] font-mono backdrop-blur-sm">
        <div className="text-zinc-500 uppercase tracking-wider mb-0.5">Total Portfolio (XRP)</div>
        <div className="text-cyan-400 font-bold text-sm">
          {valueXrp.toLocaleString(undefined, { maximumFractionDigits: 1 })} XRP
        </div>
      </div>
    </Html>
  )
}

// ── Main 3D Scene ──────────────────────────────────────────────────────────

function GravityWellScene({
  assets,
  totalPortfolioValueXrp,
  coreAllocation,
  rotationalAllocation,
  engineState,
  engineTicksCollected,
  onAssetClick,
}: XrplGravityWellProps) {
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null)
  const controlsRef = useRef<any>(null)

  // Calculate the XRP node scale based on total portfolio value
  // Base scale of 1.0 = 1000 XRP, clamped between 0.5 and 3.0
  const xrpNodeScale = useMemo(() => {
    const base = totalPortfolioValueXrp / 1000
    return Math.max(0.5, Math.min(3.0, base))
  }, [totalPortfolioValueXrp])

  // Calculate satellite positions in orbital layout
  const satelliteData = useMemo(() => {
    const count = assets.length
    if (count === 0) return []

    // Core ring radius (80% allocation) and sideline ring radius (20% allocation)
    const coreRingRadius = 3.5 + xrpNodeScale * 0.5
    const sidelineRingRadius = 5.5 + xrpNodeScale * 0.5

    return assets.map((asset, i) => {
      // Determine which ring based on a simple heuristic:
      // Assets with higher trade counts go to core ring
      const isCore = asset.tradeCount >= 3 || asset.isIndexed
      const ringRadius = isCore ? coreRingRadius : sidelineRingRadius

      // Spread assets evenly around their ring
      const coreCount = assets.filter(a => a.tradeCount >= 3 || a.isIndexed).length || 1
      const sidelineCount = assets.filter(a => a.tradeCount < 3 && !a.isIndexed).length || 1

      const indexInRing = isCore
        ? assets.filter((a, j) => j < i && (a.tradeCount >= 3 || a.isIndexed)).length
        : assets.filter((a, j) => j < i && a.tradeCount < 3 && !a.isIndexed).length

      const totalInRing = isCore ? coreCount : sidelineCount
      const angleOffset = isCore ? 0 : Math.PI / totalInRing // stagger rings
      const angle = (indexInRing / totalInRing) * Math.PI * 2 + angleOffset

      const x = Math.cos(angle) * ringRadius
      const y = Math.sin(angle) * ringRadius
      const z = (Math.random() - 0.5) * 0.5 // slight depth variation

      // True-Mass Logarithmic Scaling:
      // Raw XRP values span orders of magnitude (e.g. 0.01 XRP meme vs 10,000 XRP).
      // A linear ratio would turn large positions into giant overlapping gumballs.
      // log(1 + valueRatio) compresses the dynamic range so every asset is
      // visually distinguishable while still proportional to its true weight.
      const valueRatio = totalPortfolioValueXrp > 0
        ? asset.valueInXrp / totalPortfolioValueXrp
        : 1 / Math.max(count, 1)
      const logScale = Math.log(1 + valueRatio * 10) * 0.45
      const nodeScale = Math.max(0.12, Math.min(1.0, logScale))

      return {
        ...asset,
        position: [x, y, z] as [number, number, number],
        scale: nodeScale,
        ringRadius,
        isCore,
      }
    })
  }, [assets, xrpNodeScale, totalPortfolioValueXrp])

  return (
    <>
      {/* Ambient lighting */}
      <ambientLight intensity={0.15} />
      <pointLight position={[0, 0, 8]} intensity={1.5} color="#22d3ee" />
      <pointLight position={[0, 0, -4]} intensity={0.3} color="#06b6d4" />

      {/* Background grid */}
      <BackgroundGrid />

      {/* 80% Core orbital ring */}
      <OrbitalRing
        radius={3.5 + xrpNodeScale * 0.5}
        color={CORE_RING_COLOR}
        opacity={0.25}
        rotationSpeed={0.03}
      />
      {/* Ambient particles on core ring */}
      <ParticleRing
        radius={3.5 + xrpNodeScale * 0.5}
        count={50}
        color={CORE_RING_COLOR}
        speed={0.12}
      />

      {/* 20% Sideline orbital ring */}
      <OrbitalRing
        radius={5.5 + xrpNodeScale * 0.5}
        color={SIDELINE_RING_COLOR}
        opacity={0.15}
        rotationSpeed={-0.02}
      />
      {/* Ambient particles on sideline ring */}
      <ParticleRing
        radius={5.5 + xrpNodeScale * 0.5}
        count={35}
        color={SIDELINE_RING_COLOR}
        speed={0.08}
      />

      {/* Central XRP Gravity Well */}
      <XrpGravityWellNode scale={xrpNodeScale} engineState={engineState} />

      {/* Satellite asset nodes */}
      {satelliteData.map((sat) => (
        <SatelliteNode
          key={sat.id}
          position={sat.position}
          scale={sat.scale}
          label={sat.label}
          isIndexed={sat.isIndexed}
          poolDepthXrp={sat.poolDepthXrp}
          tradeCount={sat.tradeCount}
          totalProfit={sat.totalProfit}
          profitAsset={sat.profitAsset}
          onClick={() => {
            const newSelected = selectedAsset === sat.id ? null : sat.id
            setSelectedAsset(newSelected)
            onAssetClick?.(newSelected)
          }}
        />
      ))}

      {/* HUD elements */}
      <EngineStateBadge state={engineState} ticks={engineTicksCollected} />
      <CapitalPartitionLegend
        coreAllocation={coreAllocation}
        rotationalAllocation={rotationalAllocation}
      />
      <PortfolioValueHud valueXrp={totalPortfolioValueXrp} />

      {/* Orbit controls */}
      <OrbitControls
        ref={controlsRef}
        enableZoom={true}
        enablePan={true}
        enableRotate={true}
        zoomSpeed={0.8}
        minDistance={4}
        maxDistance={20}
        autoRotate={engineState === 'ACTIVE_IDLE'}
        autoRotateSpeed={0.15}
      />
    </>
  )
}

// ── Loading Fallback ───────────────────────────────────────────────────────

function SceneLoadingFallback() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-zinc-700 border-t-cyan-400" />
        <p className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">
          Initializing Gravity Well...
        </p>
      </div>
    </Html>
  )
}

// ── Exported Component ─────────────────────────────────────────────────────

export default function XrplGravityWell(props: XrplGravityWellProps) {
  return (
    <div className="w-full rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 shadow-xl"
      style={{ height: '600px', position: 'relative' }}
    >
      <Canvas
        camera={{ position: [0, 0, 10], fov: 50 }}
        gl={{
          antialias: true,
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
        }}
        style={{ background: BG_COLOR }}
      >
        <Suspense fallback={<SceneLoadingFallback />}>
          <GravityWellScene {...props} />
        </Suspense>
      </Canvas>

      {/* Overlay title */}
      <div className="absolute top-0 left-0 w-full p-4 pointer-events-none z-10">
        <h2 className="text-xs uppercase tracking-widest text-cyan-400 font-bold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
          [GRAVITY_WELL] XRP-Centric Liquidity Topology
        </h2>
        <p className="text-[10px] text-zinc-500 mt-1 tracking-wider">
          All asset nodes scaled proportionally to XRP value. Click nodes for details.
        </p>
      </div>
    </div>
  )
}