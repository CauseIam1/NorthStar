'use client'

import { useRef, useMemo, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  OrbitControls,
  Text,
  Line,
  Html,
} from '@react-three/drei'
import * as THREE from 'three'
import { RADAR_THEME } from '@/components/StellarThemes'
import { getCurrencyColor } from '@/utils/currencyColor'

// ── Types ──────────────────────────────────────────────────────────────────

export interface RadarSatellite {
  id: string
  label: string
  poolDepthXrp: number
  isIndexed: boolean
  isCore: boolean // true → 80% core ring, false → 20% sideline ring
}

export interface RadarCanvas3DProps {
  satellites: RadarSatellite[]
  coreAllocation: number // e.g. 0.80
  rotationalAllocation: number // e.g. 0.20
  engineState: 'WARMING_UP' | 'ACTIVE_IDLE' | 'EXECUTING'
  engineTicksCollected: number
  onSatelliteClick?: (id: string | null) => void
}

// ── Theme-derived constants ────────────────────────────────────────────────

const BG_COLOR = RADAR_THEME.background
const GRID_COLOR = RADAR_THEME.grid
const CORE_RING_COLOR = RADAR_THEME.categories.xrp_core.color // violet-600
const SIDELINE_RING_COLOR = RADAR_THEME.categories.volcanic.color // violet-400
const GRAVITY_WELL_COLOR = RADAR_THEME.categories.xrp_core.color
const GRAVITY_GLOW_COLOR = RADAR_THEME.categories.volcanic.color
const SATELLITE_DEFAULT_COLOR = RADAR_THEME.categories.volcanic.color
const MUTED_TEXT_COLOR = '#a0a0b8'

// ── Heartbeat Shader Material ─────────────────────────────────────────────

const heartbeatVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const heartbeatFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uGlowColor;
  uniform float uTime;
  uniform float uIntensity; // 0.0–1.0 engine activity

  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    // Heartbeat pulse: double-beat pattern
    float t = uTime * 1.2;
    float beat1 = sin(t * 3.14159) * 0.5 + 0.5;           // primary beat 0→1
    float beat2 = sin((t + 0.18) * 3.14159) * 0.5 + 0.5;  // secondary beat offset
    float heartbeat = max(beat1 * 0.7, beat2 * 0.3);        // combined double-pulse

    // Fresnel edge glow
    vec3 viewDir = vec3(0.0, 0.0, 1.0); // approximate for sphere
    float fresnel = 1.0 - abs(dot(vNormal, viewDir));
    fresnel = pow(fresnel, 3.0);

    // Base color with heartbeat-driven emissive pulse
    vec3 baseColor = mix(uColor, uGlowColor, heartbeat * 0.6 * uIntensity);

    // Edge glow intensifies with heartbeat
    float edgeGlow = fresnel * (0.3 + heartbeat * 0.5 * uIntensity);
    vec3 finalColor = baseColor + uGlowColor * edgeGlow;

    // Inner brightness
    float alpha = 0.85 + heartbeat * 0.15 * uIntensity;

    gl_FragColor = vec4(finalColor, alpha);
  }
`

// ── Heartbeat Gravity Well ─────────────────────────────────────────────────

function HeartbeatGravityWell({
  engineState,
}: {
  engineState: string
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.Mesh>(null)
  const shaderRef = useRef<THREE.ShaderMaterial>(null)

  const intensity = engineState === 'EXECUTING' ? 1.0
    : engineState === 'ACTIVE_IDLE' ? 0.6
    : 0.2

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    // Update shader time uniform
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t
      shaderRef.current.uniforms.uIntensity.value = intensity
    }

    // Breathing on outer glow mesh
    if (glowRef.current) {
      const breathe = 0.2 + Math.sin(t * 0.8) * 0.08 * intensity
      ;(glowRef.current.material as THREE.MeshBasicMaterial).opacity = breathe
      const s = 1.0 + Math.sin(t * 0.8) * 0.04 * intensity
      glowRef.current.scale.setScalar(s)
    }

    // Subtle scale pulse on main mesh
    if (meshRef.current) {
      const s = 1.0 + Math.sin(t * 1.6) * 0.02 * intensity
      meshRef.current.scale.setScalar(s)
    }
  })

  // Uniforms are created ONCE for the lifetime of the material (three.js
  // requires a stable object). Every dynamic value — uTime and uIntensity —
  // is written imperatively by the useFrame loop above, so nothing from
  // render scope leaks in here and this memo legitimately never re-runs.
  const shaderUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(GRAVITY_WELL_COLOR) },
      uGlowColor: { value: new THREE.Color(GRAVITY_GLOW_COLOR) },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    }),
    []
  )

  return (
    <group>
      {/* Outer atmospheric glow */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[1.5, 64, 64]} />
        <meshBasicMaterial
          color={GRAVITY_GLOW_COLOR}
          transparent
          opacity={0.2}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Main gravity well sphere with heartbeat shader */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[1.0, 64, 64]} />
        <shaderMaterial
          ref={shaderRef}
          vertexShader={heartbeatVertexShader}
          fragmentShader={heartbeatFragmentShader}
          uniforms={shaderUniforms}
          transparent
          depthWrite={true}
        />
      </mesh>

      {/* Inner bright core */}
      <mesh>
        <sphereGeometry args={[0.25, 32, 32]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.12}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

// ── Orbital Ring ───────────────────────────────────────────────────────────

function OrbitalRing({
  radius,
  color,
  opacity,
  rotationSpeed,
  lineWidth = 0.5,
  segments = 128,
}: {
  radius: number
  color: string
  opacity: number
  rotationSpeed: number
  lineWidth?: number
  segments?: number
}) {
  const ringRef = useRef<THREE.Group>(null)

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
    <group ref={ringRef}>
      <Line
        points={points}
        color={color}
        lineWidth={lineWidth}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </group>
  )
}

// ── Dashed Orbital Ring (for sideline) ────────────────────────────────────

function DashedOrbitalRing({
  radius,
  color,
  opacity,
  rotationSpeed,
  dashSize = 0.3,
  gapSize = 0.4,
}: {
  radius: number
  color: string
  opacity: number
  rotationSpeed: number
  dashSize?: number
  gapSize?: number
}) {
  const ringRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * rotationSpeed
    }
  })

  const dashSegments = useMemo(() => {
    const segments: { points: THREE.Vector3[]; color: string }[] = []
    const circumference = 2 * Math.PI * radius
    const totalSegments = Math.floor(circumference / (dashSize + gapSize))
    const anglePerUnit = (2 * Math.PI) / circumference

    for (let i = 0; i < totalSegments; i++) {
      const startAngle = i * (dashSize + gapSize) * anglePerUnit
      const endAngle = startAngle + dashSize * anglePerUnit
      const pts: THREE.Vector3[] = []
      const steps = 8
      for (let s = 0; s <= steps; s++) {
        const a = startAngle + (endAngle - startAngle) * (s / steps)
        pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0))
      }
      segments.push({ points: pts, color })
    }
    return segments
  }, [radius, dashSize, gapSize, color])

  return (
    <group ref={ringRef}>
      {dashSegments.map((seg, i) => (
        <Line
          key={i}
          points={seg.points}
          color={seg.color}
          lineWidth={0.4}
          transparent
          opacity={opacity}
          depthWrite={false}
        />
      ))}
    </group>
  )
}

// ── Ring Label ─────────────────────────────────────────────────────────────

function RingLabel({
  radius,
  angle,
  text,
  color,
}: {
  radius: number
  angle: number
  text: string
  color: string
}) {
  const x = Math.cos(angle) * radius
  const y = Math.sin(angle) * radius

  return (
    <Text
      position={[x, y, 0.1]}
      fontSize={0.22}
      color={color}
      anchorX="center"
      anchorY="middle"
      font="/fonts/GeistMono-Regular.woff2"
      outlineWidth={0.02}
      outlineColor="#000000"
    >
      {text}
    </Text>
  )
}

// ── Satellite Node ─────────────────────────────────────────────────────────

function SatelliteNode({
  position,
  scale,
  label,
  color,
  onClick,
}: {
  position: [number, number, number]
  scale: number
  label: string
  color: string
  onClick: () => void
}) {
  const meshRef = useRef<THREE.Mesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    // Subtle orbital bob
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(t * 1.0 + position[0]) * 0.12
    }
    if (ringRef.current) {
      ringRef.current.position.y = meshRef.current?.position.y ?? position[1]
    }
  })

  return (
    <group position={position}>
      {/* Satellite sphere */}
      <mesh ref={meshRef} onClick={onClick}>
        <sphereGeometry args={[scale, 32, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.4}
          roughness={0.25}
          metalness={0.15}
        />
      </mesh>

      {/* Orbital depth ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[scale + 0.12, 0.03, 16, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>

      {/* Label */}
      <Text
        position={[0, scale + 0.35, 0]}
        fontSize={0.2}
        color={MUTED_TEXT_COLOR}
        anchorX="center"
        anchorY="middle"
        font="/fonts/GeistMono-Regular.woff2"
      >
        {label}
      </Text>
    </group>
  )
}

// ── Background Grid ────────────────────────────────────────────────────────

function BackgroundGrid() {
  const gridRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (gridRef.current) {
      gridRef.current.rotation.z += delta * 0.015
    }
  })

  const gridLines = useMemo(() => {
    const lines: { points: THREE.Vector3[]; color: string }[] = []
    const size = 10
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
          lineWidth={0.25}
          transparent
          opacity={0.12}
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
        ? RADAR_THEME.categories.volcanic.color
        : '#f59e0b'

  return (
    <Html position={[0, -5.0, 0]} center style={{ pointerEvents: 'none' }}>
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
    <Html position={[5.0, 4.0, 0]} style={{ pointerEvents: 'none' }}>
      <div className="bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-2 text-[9px] font-mono backdrop-blur-sm">
        <div className="text-zinc-500 uppercase tracking-wider mb-1.5">Capital Partition</div>
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CORE_RING_COLOR }} />
          <span className="text-zinc-400">Core War Chest</span>
          <span className="font-bold" style={{ color: CORE_RING_COLOR }}>
            {(coreAllocation * 100).toFixed(0)}%
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SIDELINE_RING_COLOR }} />
          <span className="text-zinc-400">Rotational Sideline</span>
          <span className="font-bold" style={{ color: SIDELINE_RING_COLOR }}>
            {(rotationalAllocation * 100).toFixed(0)}%
          </span>
        </div>
      </div>
    </Html>
  )
}

// ── Main 3D Scene ──────────────────────────────────────────────────────────

function RadarScene({
  satellites,
  coreAllocation,
  rotationalAllocation,
  engineState,
  engineTicksCollected,
  onSatelliteClick,
}: RadarCanvas3DProps) {
  const controlsRef = useRef<any>(null)

  // Ring radii — core at 3.5, sideline at 5.5
  const CORE_RING_RADIUS = 3.5
  const SIDELINE_RING_RADIUS = 5.5

  // Compute satellite positions
  const satellitePositions = useMemo(() => {
    const coreSats = satellites.filter((s) => s.isCore)
    const sidelineSats = satellites.filter((s) => !s.isCore)

    const results: {
      sat: RadarSatellite
      position: [number, number, number]
      scale: number
    }[] = []

    // Place core satellites on the inner ring
    const coreCount = coreSats.length || 1
    coreSats.forEach((sat, i) => {
      const angle = (i / coreCount) * Math.PI * 2
      const x = Math.cos(angle) * CORE_RING_RADIUS
      const y = Math.sin(angle) * CORE_RING_RADIUS
      const z = (Math.random() - 0.5) * 0.4

      // Scale by pool depth: log10 compression for tactical UI proportions
      // 100 XRP → ~0.14 | 1k → ~0.21 | 10k → ~0.28 | 100k → ~0.35 | 1M → ~0.42
      const rawScale = sat.poolDepthXrp > 0 ? Math.log10(sat.poolDepthXrp + 1) * 0.07 : 0.15
      const scale = Math.max(0.10, Math.min(0.45, rawScale))

      results.push({ sat, position: [x, y, z], scale })
    })

    // Place sideline satellites on the outer ring, staggered
    const sidelineCount = sidelineSats.length || 1
    const staggerOffset = Math.PI / sidelineCount // half-step stagger from core
    sidelineSats.forEach((sat, i) => {
      const angle = (i / sidelineCount) * Math.PI * 2 + staggerOffset
      const x = Math.cos(angle) * SIDELINE_RING_RADIUS
      const y = Math.sin(angle) * SIDELINE_RING_RADIUS
      const z = (Math.random() - 0.5) * 0.5

      const rawScale = sat.poolDepthXrp > 0 ? Math.log10(sat.poolDepthXrp + 1) * 0.06 : 0.12
      const scale = Math.max(0.10, Math.min(0.45, rawScale))

      results.push({ sat, position: [x, y, z], scale })
    })

    return results
  }, [satellites])

  return (
    <>
      {/* Ambient lighting */}
      <ambientLight intensity={0.12} />
      <pointLight position={[0, 0, 8]} intensity={1.2} color={RADAR_THEME.categories.volcanic.color} />
      <pointLight position={[0, 0, -4]} intensity={0.25} color={RADAR_THEME.categories.xrp_core.color} />

      {/* Background grid */}
      <BackgroundGrid />

      {/* ── 80% Core Orbital Ring (solid) ── */}
      <OrbitalRing
        radius={CORE_RING_RADIUS}
        color={CORE_RING_COLOR}
        opacity={0.3}
        rotationSpeed={0.04}
        lineWidth={0.6}
      />
      <RingLabel
        radius={CORE_RING_RADIUS}
        angle={Math.PI * 0.25}
        text="80% CORE"
        color={CORE_RING_COLOR}
      />

      {/* ── 20% Sideline Orbital Ring (dashed) ── */}
      <DashedOrbitalRing
        radius={SIDELINE_RING_RADIUS}
        color={SIDELINE_RING_COLOR}
        opacity={0.2}
        rotationSpeed={-0.025}
        dashSize={0.35}
        gapSize={0.5}
      />
      <RingLabel
        radius={SIDELINE_RING_RADIUS}
        angle={-Math.PI * 0.25}
        text="20% SIDELINE"
        color={SIDELINE_RING_COLOR}
      />

      {/* ── Central Gravity Well ── */}
      <HeartbeatGravityWell engineState={engineState} />

      {/* ── Satellite Nodes ── */}
      {satellitePositions.map(({ sat, position, scale }) => (
        <SatelliteNode
          key={sat.id}
          position={position}
          scale={scale}
          label={sat.label}
          color={getCurrencyColor(sat.label) || SATELLITE_DEFAULT_COLOR}
          onClick={() => onSatelliteClick?.(sat.id)}
        />
      ))}

      {/* ── HUD Elements ── */}
      <EngineStateBadge state={engineState} ticks={engineTicksCollected} />
      <CapitalPartitionLegend
        coreAllocation={coreAllocation}
        rotationalAllocation={rotationalAllocation}
      />

      {/* ── Orbit Controls ── */}
      <OrbitControls
        ref={controlsRef}
        enableZoom={true}
        enablePan={true}
        enableRotate={true}
        zoomSpeed={0.8}
        minDistance={3}
        maxDistance={18}
        autoRotate={engineState === 'ACTIVE_IDLE'}
        autoRotateSpeed={0.12}
      />
    </>
  )
}

// ── Loading Fallback ───────────────────────────────────────────────────────

function SceneLoadingFallback() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3">
        <div
          className="animate-spin rounded-full h-8 w-8 border-2 border-zinc-800"
          style={{ borderTopColor: RADAR_THEME.categories.volcanic.color }}
        />
        <p className="text-[10px] text-zinc-500 font-mono tracking-widest uppercase">
          Initializing Radar Core...
        </p>
      </div>
    </Html>
  )
}

// ── Exported Component ─────────────────────────────────────────────────────

export default function RadarCanvas3D(props: RadarCanvas3DProps) {
  return (
    <div
      className="w-full rounded-lg overflow-hidden border border-zinc-800 shadow-xl"
      style={{ height: '600px', position: 'relative', background: BG_COLOR }}
    >
      <Canvas
        camera={{ position: [0, 0, 9], fov: 50 }}
        gl={{
          antialias: true,
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        style={{ background: BG_COLOR }}
      >
        <Suspense fallback={<SceneLoadingFallback />}>
          <RadarScene {...props} />
        </Suspense>
      </Canvas>

      {/* Overlay title */}
      <div className="absolute top-0 left-0 w-full p-4 pointer-events-none z-10">
        <h2
          className="text-xs uppercase tracking-widest font-bold flex items-center gap-2"
          style={{ color: RADAR_THEME.categories.volcanic.color }}
        >
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: RADAR_THEME.categories.volcanic.color }}
          />
          [RADAR_CORE] Asset-to-Asset Pool Topology
        </h2>
        <p className="text-[10px] text-zinc-500 mt-1 tracking-wider">
          Satellites scaled by XRP pool depth. Core (80%) / Sideline (20%) capital partition.
        </p>
      </div>
    </div>
  )
}