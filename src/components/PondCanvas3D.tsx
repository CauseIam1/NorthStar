'use client'

import { useEffect, useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import * as THREE from 'three'
import { getCurrencyColor } from '@/utils/currencyColor'
import type { PondState } from '@/app/api/trading-bot/pond-state/route'

// ── Types ──────────────────────────────────────────────────────────────────

export interface PondAssetNode {
  id: string
  label: string
  valueInXrp: number
  poolDepthXrp: number
  isIndexed: boolean
  tradeCount: number
  totalProfit: number
  profitAsset: string
}

interface PondCanvas3DProps {
  pondState: PondState | null
  error: string | null
  assets?: PondAssetNode[]
}

// ── Heartbeat Glow Shader Material ──────────────────────────────────────────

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
  uniform float uTime;
  uniform float uPulsePhase;
  uniform vec3 uCoreColor;
  uniform vec3 uGlowColor;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    // Low-frequency heartbeat: two quick pulses then a long pause
    // Simulate a cardiac rhythm: lub-dub ... pause ...
    float t = uTime * 0.8 + uPulsePhase;
    float cycle = mod(t, 3.14159265 * 2.0);

    // Two gaussian pulses per cycle
    float pulse1 = exp(-pow((cycle - 0.5) * 6.0, 2.0));
    float pulse2 = exp(-pow((cycle - 1.2) * 5.0, 2.0));
    float heartbeat = pulse1 * 0.7 + pulse2 * 1.0;

    // Base ambient glow — always slightly lit
    float baseGlow = 0.12;

    // Fresnel-like edge glow based on normal vs view
    float fresnel = pow(1.0 - abs(vNormal.z), 2.5);

    // Combine: base + heartbeat-driven pulse + fresnel edge
    float glowIntensity = baseGlow + heartbeat * 0.55 + fresnel * 0.25;

    // Color shifts from core (deep blue-cyan) to glow (bright cyan) during pulses
    vec3 color = mix(uCoreColor, uGlowColor, heartbeat * 0.6 + fresnel * 0.3);

    // Add a subtle rim of pure glow on the fresnel edge
    color += uGlowColor * fresnel * 0.15;

    gl_FragColor = vec4(color * (0.6 + glowIntensity * 1.4), 1.0);
  }
`

// ── Central XRP Gravity Well ────────────────────────────────────────────────

function XrpGravityWell({ pulsePhase }: { pulsePhase: number }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const glowRef = useRef<THREE.Mesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  const shaderUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulsePhase: { value: pulsePhase },
      uCoreColor: { value: new THREE.Color('#002244') },
      uGlowColor: { value: new THREE.Color('#00A8FF') },
    }),
    [pulsePhase]
  )

  useFrame((state) => {
    const t = state.clock.getElapsedTime()
    shaderUniforms.uTime.value = t

    // Slow rotation of the core
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.003
      meshRef.current.rotation.x = Math.sin(t * 0.2) * 0.08
    }

    // Outer glow shell pulses with heartbeat
    if (glowRef.current) {
      const cycle = (t * 0.8 + pulsePhase) % (Math.PI * 2)
      const pulse1 = Math.exp(-Math.pow((cycle - 0.5) * 6, 2))
      const pulse2 = Math.exp(-Math.pow((cycle - 1.2) * 5, 2))
      const heartbeat = pulse1 * 0.7 + pulse2 * 1.0
      const scale = 1.0 + heartbeat * 0.18
      glowRef.current.scale.setScalar(scale)
      // Also pulse opacity via material
      const mat = glowRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = 0.08 + heartbeat * 0.14
    }

    // Ring gently bobs
    if (ringRef.current) {
      ringRef.current.rotation.z += 0.002
      ringRef.current.position.y = 0.5 + Math.sin(t * 0.5) * 0.15
    }
  })

  return (
    <group>
      {/* Core sphere with heartbeat shader */}
      <mesh ref={meshRef} position={[0, 0, 0]}>
        <icosahedronGeometry args={[1.0, 3]} />
        <shaderMaterial
          vertexShader={heartbeatVertexShader}
          fragmentShader={heartbeatFragmentShader}
          uniforms={shaderUniforms}
          transparent={false}
        />
      </mesh>

      {/* Outer glow shell — semi-transparent larger sphere */}
      <mesh ref={glowRef} position={[0, 0, 0]}>
        <icosahedronGeometry args={[1.35, 2]} />
        <meshBasicMaterial
          color="#00A8FF"
          transparent
          opacity={0.08}
          depthWrite={false}
        />
      </mesh>

      {/* Orbiting ring — subtle accent */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.3, 0, 0]} position={[0, 0, 0]}>
        <torusGeometry args={[1.65, 0.015, 16, 120]} />
        <meshStandardMaterial
          color="#00A8FF"
          roughness={0.15}
          metalness={0.9}
          emissive="#00A8FF"
          emissiveIntensity={0.4}
        />
      </mesh>

      {/* Second ring — tilted differently */}
      <mesh rotation={[Math.PI / 3.5, Math.PI / 6, 0]} position={[0, 0, 0]}>
        <torusGeometry args={[1.8, 0.01, 16, 100]} />
        <meshStandardMaterial
          color="#00A8FF"
          roughness={0.2}
          metalness={0.7}
          emissive="#00A8FF"
          emissiveIntensity={0.2}
          transparent
          opacity={0.5}
        />
      </mesh>
    </group>
  )
}

// ── Satellite Asset Nodes ───────────────────────────────────────────────────

function SatelliteNodes({
  assets,
  pondState,
}: {
  assets: PondAssetNode[]
  pondState: PondState | null
}) {
  const groupRef = useRef<THREE.Group>(null)

  // Pre-compute orbital positions for each asset
  const orbitalData = useMemo(() => {
    const count = Math.min(assets.length, 16)
    return assets.slice(0, count).map((asset, i) => {
      const angle = (i / count) * Math.PI * 2
      const orbitRadius = 3.2 + (asset.poolDepthXrp / 500) * 2.5 // deeper pools orbit further out
      const baseY = Math.sin(i * 1.3) * 1.2
      const rawSize = asset.poolDepthXrp > 0 ? Math.log10(asset.poolDepthXrp + 1) * 0.07 : 0.10
      const size = Math.max(0.10, Math.min(0.45, rawSize))
      const color =
        new THREE.Color(getCurrencyColor(asset.id))
      return {
        asset,
        angle,
        orbitRadius,
        baseY,
        size,
        color,
        speed: 0.08 + (asset.tradeCount / 50) * 0.2, // faster orbit for more active pairs
      }
    })
  }, [assets])

  useFrame((state) => {
    if (!groupRef.current) return
    const t = state.clock.getElapsedTime()

    groupRef.current.children.forEach((child, i) => {
      const data = orbitalData[i]
      if (!data) return
      const angle = data.angle + t * data.speed * 0.3
      child.position.x = Math.cos(angle) * data.orbitRadius
      child.position.z = Math.sin(angle) * data.orbitRadius
      child.position.y = data.baseY + Math.sin(t * 0.4 + i) * 0.4
    })
  })

  return (
    <group ref={groupRef}>
      {orbitalData.map((data, i) => (
        <group key={data.asset.id}>
          {/* Satellite sphere */}
          <mesh>
            <sphereGeometry args={[data.size, 16, 16]} />
            <meshStandardMaterial
              color={data.color}
              roughness={0.2}
              metalness={0.8}
              emissive={data.color}
              emissiveIntensity={0.5}
            />
          </mesh>
          {/* Small glow halo */}
          <mesh>
            <sphereGeometry args={[data.size * 1.6, 8, 8]} />
            <meshBasicMaterial
              color={data.color}
              transparent
              opacity={0.12}
              depthWrite={false}
            />
          </mesh>
          {/* Connecting tether line to center (subtle) */}
          <mesh>
            <cylinderGeometry args={[0.008, 0.008, 1, 6]} />
            <meshBasicMaterial
              color={data.color}
              transparent
              opacity={0.08}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ── Shared Orbital Utilities ────────────────────────────────────────────────
// Extracted so EventVisualizers, ShockwaveEffect, and KineticTorpedoSwarm
// can resolve node positions from the same orbital model used by SatelliteNodes.

interface OrbitalDatum {
  angle: number
  orbitRadius: number
  baseY: number
  poolDepthXrp: number
}

function computeOrbitalData(assets: PondAssetNode[]): OrbitalDatum[] {
  const count = Math.min(assets.length, 16)
  return assets.slice(0, count).map((asset, i) => {
    const angle = (i / count) * Math.PI * 2
    const orbitRadius = 3.2 + (asset.poolDepthXrp / 500) * 2.5
    const baseY = Math.sin(i * 1.3) * 1.2
    return { angle, orbitRadius, baseY, poolDepthXrp: asset.poolDepthXrp }
  })
}

function getNodePosition(
  idx: number,
  t: number,
  data: OrbitalDatum[]
): [number, number, number] {
  if (idx >= data.length) return [0, 0, 0]
  const d = data[idx]
  const speed = 0.08 + idx * 0.02
  const angle = d.angle + t * speed * 0.3
  const x = Math.cos(angle) * d.orbitRadius
  const z = Math.sin(angle) * d.orbitRadius
  const y = d.baseY + Math.sin(t * 0.4 + idx) * 0.4
  return [x, y, z]
}

// ── Micro-Data Plankton Particle System ─────────────────────────────────────

function PlanktonParticles({
  assets,
  pondState,
}: {
  assets: PondAssetNode[]
  pondState: PondState | null
}) {
  const pointsRef = useRef<THREE.Points>(null)
  const particleDataRef = useRef<
    {
      originIdx: number
      targetIdx: number
      progress: number
      speed: number
      offsetY: number
      curvePhase: number
    }[]
  >([])

  const particleCount = 120

  // Build orbital positions lookup (mirrors SatelliteNodes)
  const orbitalData = useMemo(() => computeOrbitalData(assets), [assets])

  // Initialize particle data once
  const initialized = useRef(false)

  // Create geometry and attributes
  const { positions, colors, sizes } = useMemo(() => {
    const pos = new Float32Array(particleCount * 3) 
    const col = new Float32Array(particleCount * 3)
    const siz = new Float32Array(particleCount)

    for (let i = 0; i < particleCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 8
      pos[i * 3 + 1] = (Math.random() - 0.5) * 4
      pos[i * 3 + 2] = (Math.random() - 0.5) * 8

      // Bioluminescent colors: cyan, emerald, soft blue
      const colorChoice = Math.random()
      if (colorChoice < 0.4) {
        col[i * 3] = 0.2; col[i * 3 + 1] = 0.8; col[i * 3 + 2] = 0.9 // cyan
      } else if (colorChoice < 0.75) {
        col[i * 3] = 0.2; col[i * 3 + 1] = 0.85; col[i * 3 + 2] = 0.6 // emerald
      } else {
        col[i * 3] = 0.5; col[i * 3 + 1] = 0.55; col[i * 3 + 2] = 0.95 // indigo
      }

      siz[i] = 0.015 + Math.random() * 0.04 
    }

    return { positions: pos, colors: col, sizes: siz }
  }, [])

  // Initialize particle routing data
  useEffect(() => {
    if (initialized.current || orbitalData.length < 2) return
    initialized.current = true

    const data: typeof particleDataRef.current = []
    for (let i = 0; i < particleCount; i++) {
      const originIdx = Math.floor(Math.random() * orbitalData.length)
      let targetIdx = Math.floor(Math.random() * orbitalData.length)
      // Avoid same origin/target
      if (targetIdx === originIdx) {
        targetIdx = (targetIdx + 1) % orbitalData.length
      }
      data.push({
        originIdx,
        targetIdx,
        progress: Math.random(), // start at random point along path
        speed: 0.003 + Math.random() * 0.015, // drift speed
        offsetY: (Math.random() - 0.5) * 1.5,
        curvePhase: Math.random() * Math.PI * 2,
      })
    }
    particleDataRef.current = data
  }, [orbitalData])

  useFrame((state) => {
    if (!pointsRef.current || orbitalData.length < 2) return
    const t = state.clock.getElapsedTime()
    const posAttr = pointsRef.current.geometry.attributes.position
    const posArray = posAttr.array as Float32Array
    const pData = particleDataRef.current

    for (let i = 0; i < particleCount; i++) {
      const pd = pData[i]
      if (!pd) continue

      // Advance progress
      pd.progress += pd.speed
      if (pd.progress > 1.0) {
        pd.progress -= 1.0
        // Pick new target
        pd.originIdx = pd.targetIdx
        let newTarget = Math.floor(Math.random() * orbitalData.length)
        if (newTarget === pd.originIdx && orbitalData.length > 1) {
          newTarget = (newTarget + 1) % orbitalData.length
        }
        pd.targetIdx = newTarget
      }

      // Get origin and target positions
      const [ox, oy, oz] = getNodePosition(pd.originIdx, t, orbitalData)
      const [tx, ty, tz] = getNodePosition(pd.targetIdx, t, orbitalData)

      // Interpolate with a bezier-like arc
      const p = pd.progress
      // Ease in-out
      const ep = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2

      const mx = ox + (tx - ox) * ep
      const my = oy + (ty - oy) * ep + Math.sin(p * Math.PI) * (1.2 + pd.offsetY)
      const mz = oz + (tz - oz) * ep

      // Add subtle sinusoidal drift
      const driftX = Math.sin(t * 0.7 + pd.curvePhase) * 0.15
      const driftZ = Math.cos(t * 0.6 + pd.curvePhase) * 0.15

      posArray[i * 3] = mx + driftX
      posArray[i * 3 + 1] = my
      posArray[i * 3 + 2] = mz + driftZ
    }

    posAttr.needsUpdate = true
  })

  // Create circular particle texture via canvas
  const particleTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'rgba(56, 189, 248, 1)')
    gradient.addColorStop(0.2, 'rgba(56, 189, 248, 0.8)')
    gradient.addColorStop(0.5, 'rgba(14, 165, 233, 0.3)')
    gradient.addColorStop(1, 'rgba(14, 165, 233, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(canvas)
  }, [])

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={particleCount}
          array={colors}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-size"
          count={particleCount}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.08}
        map={particleTexture}
        vertexColors
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        transparent
        opacity={0.7}
        sizeAttenuation
      />
    </points>
  )
}

// ── Splash / Strike / Ghost Visualizers ─────────────────────────────────────

function EventVisualizers({
  pondState,
  assets,
}: {
  pondState: PondState | null
  assets: PondAssetNode[]
}) {
  const splashesRef = useRef<THREE.Group>(null)
  const activeSplashesRef = useRef<
    { pos: [number, number, number]; startTime: number; color: string; nodeIdx: number }[]
  >([])

  // Build a lookup: asset node ID → orbital index
  const nodeIdToIndex = useMemo(() => {
    const map: Record<string, number> = {}
    assets.forEach((a, i) => {
      map[a.id] = i
    })
    return map
  }, [assets])

  // Track new splashes — map to actual node positions
  useEffect(() => {
    if (!pondState?.recentSplashes.length || !assets.length) return

    const now = performance.now() / 1000
    const newSplashes = pondState.recentSplashes.slice(0, 5).map((s, i) => {
      const nodeIdx = nodeIdToIndex[s.assetNodeId] ?? Math.floor(Math.random() * assets.length)
      return {
        pos: [0, 0, 0] as [number, number, number], // will be resolved in useFrame
        startTime: now + i * 0.1,
        color: s.direction === 'SELL' ? '#f59e0b' : '#38bdf8', // amber for sells, blue for buys
        nodeIdx,
      }
    })
    activeSplashesRef.current = [...activeSplashesRef.current, ...newSplashes].slice(-20)
  }, [pondState?.recentSplashes, assets, nodeIdToIndex])

  useFrame((state, delta) => {
    if (!splashesRef.current) return
    const t = state.clock.getElapsedTime()

    // Clean up old splashes
    activeSplashesRef.current = activeSplashesRef.current.filter(
      (s) => t - s.startTime < 3.0
    )

    // Resolve positions from orbital data
    const orbitalData = computeOrbitalData(assets)

    // Update splash children
    while (splashesRef.current.children.length < activeSplashesRef.current.length) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.05, 0.08, 16),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.6,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
      splashesRef.current.add(mesh)
    }
    while (splashesRef.current.children.length > activeSplashesRef.current.length) {
      splashesRef.current.remove(splashesRef.current.children[0])
    }

    splashesRef.current.children.forEach((child, i) => {
      const s = activeSplashesRef.current[i]
      if (!s) return
      const age = t - s.startTime
      const life = Math.max(0, 1 - age / 3.0)

      // Resolve actual node position
      const [nx, ny, nz] = getNodePosition(s.nodeIdx, t, orbitalData)
      s.pos[0] = nx
      s.pos[1] = ny
      s.pos[2] = nz

      child.position.set(s.pos[0], s.pos[1], s.pos[2])
      child.scale.setScalar(1 + age * 2.5)
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
      mat.color.set(s.color)
      mat.opacity = life * 0.5
    })
  })

  return <group ref={splashesRef} />
}

// ── Shockwave Effect ────────────────────────────────────────────────────────
// Radial distortion ripple expanding from impacted AMM nodes

function ShockwaveEffect({
  pondState,
  assets,
}: {
  pondState: PondState | null
  assets: PondAssetNode[]
}) {
  const shockwavesRef = useRef<THREE.Group>(null)
  const activeWavesRef = useRef<
    { pos: [number, number, number]; startTime: number; nodeIdx: number; type: 'splash' | 'strike' }[]
  >([])

  const nodeIdToIndex = useMemo(() => {
    const map: Record<string, number> = {}
    assets.forEach((a, i) => {
      map[a.id] = i
    })
    return map
  }, [assets])

  // Spawn shockwaves from splashes AND strikes
  useEffect(() => {
    if (!assets.length) return
    const now = performance.now() / 1000
    const newWaves: typeof activeWavesRef.current = []

    // Splashes → shockwave at impacted node
    if (pondState?.recentSplashes.length) {
      pondState.recentSplashes.slice(0, 3).forEach((s, i) => {
        const nodeIdx = nodeIdToIndex[s.assetNodeId] ?? Math.floor(Math.random() * assets.length)
        newWaves.push({
          pos: [0, 0, 0],
          startTime: now + i * 0.15,
          nodeIdx,
          type: 'splash' as const,
        })
      })
    }

    // Strikes → shockwave at each node in the path
    if (pondState?.recentStrikes.length) {
      pondState.recentStrikes.slice(0, 3).forEach((strike, si) => {
        strike.pathNodeIds.forEach((nodeId, pi) => {
          const nodeIdx = nodeIdToIndex[nodeId] ?? Math.floor(Math.random() * assets.length)
          newWaves.push({
            pos: [0, 0, 0],
            startTime: now + si * 0.2 + pi * 0.08,
            nodeIdx,
            type: 'strike' as const,
          })
        })
      })
    }

    activeWavesRef.current = [...activeWavesRef.current, ...newWaves].slice(-30)
  }, [pondState?.recentSplashes, pondState?.recentStrikes, assets, nodeIdToIndex])

  useFrame((state) => {
    if (!shockwavesRef.current) return
    const t = state.clock.getElapsedTime()
    const orbitalData = computeOrbitalData(assets)

    // Clean up old shockwaves (2.5s lifetime)
    activeWavesRef.current = activeWavesRef.current.filter(
      (w) => t - w.startTime < 2.5
    )

    // Ensure enough ring meshes
    while (shockwavesRef.current.children.length < activeWavesRef.current.length) {
      const ringGeo = new THREE.TorusGeometry(0.15, 0.02, 8, 32)
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      shockwavesRef.current.add(ring)
    }
    while (shockwavesRef.current.children.length > activeWavesRef.current.length) {
      const child = shockwavesRef.current.children[0]
      shockwavesRef.current.remove(child)
      ;(child as THREE.Mesh).geometry.dispose()
      ;((child as THREE.Mesh).material as THREE.Material).dispose()
    }

    shockwavesRef.current.children.forEach((child, i) => {
      const w = activeWavesRef.current[i]
      if (!w) return
      const age = t - w.startTime
      const life = Math.max(0, 1 - age / 2.5)

      // Resolve node position
      const [nx, ny, nz] = getNodePosition(w.nodeIdx, t, orbitalData)
      child.position.set(nx, ny, nz)
      // Face the camera roughly (horizontal ring tilted slightly)
      child.rotation.x = Math.PI / 2 + Math.sin(age * 3) * 0.15

      // Expand ring outward — shockwave grows from 0.15 to 3.0 radius
      const scale = 0.15 + age * 3.5
      child.scale.setScalar(scale)

      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
      // Splash shockwaves = electric amber, Strike shockwaves = emerald green
      mat.color.set(w.type === 'splash' ? '#f59e0b' : '#34d399')
      // Fade out: opacity peaks early then decays
      const opacityCurve = age < 0.3 ? age / 0.3 : life
      mat.opacity = opacityCurve * 0.7
    })
  })

  return <group ref={shockwavesRef} />
}

// ── Kinetic Torpedo Swarm ───────────────────────────────────────────────────
// High-velocity particle stream from central XRP well to target node on strike

function KineticTorpedoSwarm({
  pondState,
  assets,
}: {
  pondState: PondState | null
  assets: PondAssetNode[]
}) {
  const torpedoesRef = useRef<THREE.Points>(null)
  const TORPEDO_COUNT = 200

  // Each torpedo: { progress, targetNodeIdx, startTime, pathNodeIds, profit }
  const activeTorpedoesRef = useRef<
    {
      progress: number
      targetNodeIdx: number
      startTime: number
      pathNodeIds: string[]
      profit: number
      success: boolean
    }[]
  >([])

  const nodeIdToIndex = useMemo(() => {
    const map: Record<string, number> = {}
    assets.forEach((a, i) => {
      map[a.id] = i
    })
    return map
  }, [assets])

  // Spawn torpedo swarms on new strikes
  useEffect(() => {
    if (!pondState?.recentStrikes.length || !assets.length) return
    const now = performance.now() / 1000

    pondState.recentStrikes.slice(0, 3).forEach((strike, si) => {
      // Target the last node in the path (where profit settles)
      const lastNodeId = strike.pathNodeIds[strike.pathNodeIds.length - 1]
      const targetIdx = nodeIdToIndex[lastNodeId] ?? Math.floor(Math.random() * assets.length)

      // Spawn multiple torpedo waves per strike
      for (let wave = 0; wave < 3; wave++) {
        activeTorpedoesRef.current.push({
          progress: 0,
          targetNodeIdx: targetIdx,
          startTime: now + si * 0.3 + wave * 0.12,
          pathNodeIds: strike.pathNodeIds,
          profit: strike.profitXrp,
          success: strike.success,
        })
      }
    })

    // Cap total active torpedoes
    activeTorpedoesRef.current = activeTorpedoesRef.current.slice(-30)
  }, [pondState?.recentStrikes, assets, nodeIdToIndex])

  // Positions buffer
  const positions = useMemo(
    () => new Float32Array(TORPEDO_COUNT * 3),
    []
  )
  const colors = useMemo(() => new Float32Array(TORPEDO_COUNT * 3), [])
  const sizes = useMemo(() => new Float32Array(TORPEDO_COUNT), [])

  useFrame((state) => {
    if (!torpedoesRef.current) return
    const t = state.clock.getElapsedTime()
    const orbitalData = computeOrbitalData(assets)

    // Remove completed torpedoes (progress >= 1.0 and aged out)
    activeTorpedoesRef.current = activeTorpedoesRef.current.filter(
      (torp) => t - torp.startTime < 3.0
    )

    // Update torpedo progress
    activeTorpedoesRef.current.forEach((torp) => {
      const age = t - torp.startTime
      if (age < 0) return // hasn't started yet
      // Fast ease-out: reaches target in ~0.8s
      torp.progress = Math.min(1, age / 0.8)
    })

    const posArray = positions
    const colArray = colors
    const sizeArray = sizes

    // Distribute torpedo particles across active torpedoes
    const activeCount = activeTorpedoesRef.current.length
    const particlesPerTorpedo = activeCount > 0 ? Math.floor(TORPEDO_COUNT / activeCount) : 0

    for (let i = 0; i < TORPEDO_COUNT; i++) {
      const torpIdx = activeCount > 0 ? Math.min(Math.floor(i / particlesPerTorpedo), activeCount - 1) : 0
      const torp = activeTorpedoesRef.current[torpIdx]

      if (!torp) {
        // Hide unused particles
        posArray[i * 3] = 0
        posArray[i * 3 + 1] = -999
        posArray[i * 3 + 2] = 0
        colArray[i * 3] = 0
        colArray[i * 3 + 1] = 0
        colArray[i * 3 + 2] = 0
        sizeArray[i] = 0
        continue
      }

      const [tx, ty, tz] = getNodePosition(torp.targetNodeIdx, t, orbitalData)

      // Origin: central XRP well (0, 0.3, 0)
      const ox = 0
      const oy = 0.3
      const oz = 0

      // Progress with per-particle offset for swarm effect
      const localOffset = (i % particlesPerTorpedo) / particlesPerTorpedo
      const p = Math.max(0, Math.min(1, torp.progress - localOffset * 0.3))

      // Bezier arc from center to target
      const ep = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      const mx = ox + (tx - ox) * ep
      const my = oy + (ty - oy) * ep + Math.sin(p * Math.PI) * 1.8
      const mz = oz + (tz - oz) * ep

      // Add swarm spread — particles fan out slightly
      const spreadAngle = (i % 17) * 0.37 + torpIdx * 1.2
      const spreadRadius = 0.08 * (1 - p) * 2.5
      const sx = mx + Math.cos(spreadAngle) * spreadRadius
      const sy = my + Math.sin(spreadAngle * 1.7) * spreadRadius * 0.6
      const sz = mz + Math.sin(spreadAngle) * spreadRadius

      posArray[i * 3] = sx
      posArray[i * 3 + 1] = sy
      posArray[i * 3 + 2] = sz

      // Color: success = emerald green, failure = crimson
      const isSuccess = torp.success
      const baseR = isSuccess ? 0.2 : 0.93
      const baseG = isSuccess ? 0.83 : 0.15
      const baseB = isSuccess ? 0.4 : 0.15

      // Brightness peaks mid-flight
      const brightness = p < 0.1 ? p / 0.1 : p > 0.9 ? (1 - p) / 0.1 : 1
      colArray[i * 3] = baseR * brightness
      colArray[i * 3 + 1] = baseG * brightness
      colArray[i * 3 + 2] = baseB * brightness

      // Size: larger at start and end, tighter mid-flight
      sizeArray[i] = (0.04 + Math.sin(p * Math.PI) * 0.06) * (1 + localOffset * 0.5)
    }

    const posAttr = torpedoesRef.current.geometry.getAttribute('position') as THREE.BufferAttribute
    const colAttr = torpedoesRef.current.geometry.getAttribute('color') as THREE.BufferAttribute
    const sizeAttr = torpedoesRef.current.geometry.getAttribute('size') as THREE.BufferAttribute
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
    sizeAttr.needsUpdate = true
  })

  // Torpedo particle texture — sharp, high-energy dot
  const torpedoTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.1, 'rgba(255, 255, 255, 0.95)')
    gradient.addColorStop(0.3, 'rgba(52, 211, 153, 0.7)')
    gradient.addColorStop(0.6, 'rgba(16, 185, 129, 0.2)')
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 32, 32)
    return new THREE.CanvasTexture(canvas)
  }, [])

  return (
    <points ref={torpedoesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={TORPEDO_COUNT}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={TORPEDO_COUNT}
          array={colors}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-size"
          count={TORPEDO_COUNT}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        map={torpedoTexture}
        vertexColors
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        transparent
        opacity={0.85}
        sizeAttenuation
      />
    </points>
  )
}

// ── Scene Content ──────────────────────────────────────────────────────────

function PondScene({
  pondState,
  assets,
}: {
  pondState: PondState | null
  assets: PondAssetNode[]
}) {
  const prevStateRef = useRef<PondState | null>(null)

  // Log pondState to console whenever it changes
  useEffect(() => {
    if (pondState && pondState !== prevStateRef.current) {
      console.log(
        `%c[POND_CANVAS_3D] %cReal-time pond state received:`,
        'color: #34d399; font-weight: bold;',
        'color: #a1a1aa;',
        {
          engineState: pondState.engineState,
          engineTicksCollected: pondState.engineTicksCollected,
          splashes: pondState.recentSplashes.length,
          strikes: pondState.recentStrikes.length,
          ghostPaths: pondState.ghostPaths.length,
          lastLedgerUpdate: pondState.lastLedgerUpdate,
          assetCount: assets.length,
          timestamp: new Date().toISOString(),
        }
      )
      prevStateRef.current = pondState
    }
  }, [pondState, assets.length])

  // Unique pulse phase per scene instance for the gravity well
  const pulsePhase = useMemo(() => Math.random() * Math.PI * 2, [])

  return (
    <>
      {/* Ambient light for base illumination */}
      <ambientLight intensity={0.12} color="#0a1a2e" />

      {/* Key light from above-right — cool blue tint */}
      <directionalLight
        position={[8, 12, 6]}
        intensity={0.35}
        color="#38bdf8"
      />

      {/* Fill light from below-left — subtle emerald */}
      <directionalLight
        position={[-6, -4, -4]}
        intensity={0.18}
        color="#34d399"
      />

      {/* Point light at center for pond glow */}
      <pointLight
        position={[0, 2, 0]}
        intensity={0.45}
        color="#0ea5e9"
        distance={18}
      />

      {/* Dark ground plane — the pond surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.5, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial
          color="#06060f"
          roughness={0.95}
          metalness={0.05}
        />
      </mesh>

      {/* Subtle grid on the pond surface */}
      <Grid
        position={[0, -2.49, 0]}
        args={[20, 20]}
        cellSize={1}
        cellThickness={0.3}
        cellColor="#0f172a"
        sectionSize={4}
        sectionThickness={0.6}
        sectionColor="#1e293b"
        fadeDistance={30}
        fadeStrength={1.5}
        infiniteGrid={false}
      />

      {/* ── Central XRP Gravity Well ── */}
      <XrpGravityWell pulsePhase={pulsePhase} />

      {/* ── Satellite Asset Nodes ── */}
      {assets.length > 0 && (
        <SatelliteNodes assets={assets} pondState={pondState} />
      )}

      {/* ── Micro-Data Plankton ── */}
      {assets.length > 1 && (
        <PlanktonParticles assets={assets} pondState={pondState} />
      )}

      {/* ── Event Visualizers (splashes, strikes) ── */}
      <EventVisualizers pondState={pondState} assets={assets} />

      {/* ── Shockwave Effect ── */}
      <ShockwaveEffect pondState={pondState} assets={assets} />

      {/* ── Kinetic Torpedo Swarm ── */}
      <KineticTorpedoSwarm pondState={pondState} assets={assets} />
    </>
  )
}

// ── Engine State Badge Overlay ─────────────────────────────────────────────

function EngineStateOverlay({ pondState }: { pondState: PondState | null }) {
  if (!pondState) return null

  const stateColor =
    pondState.engineState === 'EXECUTING'
      ? '#34d399'
      : pondState.engineState === 'ACTIVE_IDLE'
        ? '#38bdf8'
        : '#fbbf24'

  return (
    <div className="absolute top-3 left-3 z-10 pointer-events-none">
      <div
        className="flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-mono tracking-wider"
        style={{
          backgroundColor: 'rgba(9, 9, 11, 0.9)',
          borderColor: 'rgba(39, 39, 42, 0.6)',
          color: '#a1a1aa',
        }}
      >
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: stateColor }}
        />
        <span>
          {pondState.engineState.replace(/_/g, ' ')} · TICK{' '}
          {pondState.engineTicksCollected}/10
        </span>
      </div>
    </div>
  )
}

// ── Stats Overlay ──────────────────────────────────────────────────────────

function StatsOverlay({
  pondState,
  assetCount,
}: {
  pondState: PondState | null
  assetCount: number
}) {
  if (!pondState) return null

  return (
    <div className="absolute bottom-3 right-3 z-10 pointer-events-none">
      <div
        className="flex gap-3 text-[9px] font-mono tracking-wider"
        style={{ color: 'rgba(161, 161, 170, 0.6)' }}
      >
        <span style={{ color: '#38bdf8' }}>
          ● {pondState.recentSplashes.length} SPLASHES
        </span>
        <span style={{ color: '#34d399' }}>
          ● {pondState.recentStrikes.length} STRIKES
        </span>
        <span style={{ color: '#fbbf24' }}>
          ● {pondState.ghostPaths.length} GHOSTS
        </span>
        <span style={{ color: '#a78bfa' }}>
          ◇ {assetCount} NODES
        </span>
      </div>
    </div>
  )
}

// ── Exported Component ─────────────────────────────────────────────────────

export default function PondCanvas3D({
  pondState,
  error,
  assets = [],
}: PondCanvas3DProps) {
  return (
    <div
      className="relative w-full rounded-lg overflow-hidden border border-zinc-800 shadow-xl"
      style={{ height: '500px', background: '#06060f' }}
    >
      {/* Title bar */}
      <div className="absolute top-0 left-0 w-full p-4 pointer-events-none z-10">
        <h2 className="text-xs uppercase tracking-widest text-sky-400 font-bold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
          [POND_CANVAS_3D] Bioluminescent Pond — Ambient Life Layer
        </h2>
        <p className="text-[10px] text-zinc-500 mt-1 tracking-wider">
          R3F Canvas · Heartbeat Gravity Well · {assets.length} Satellite Nodes · Micro-Data Plankton
        </p>
      </div>

      {/* R3F Canvas */}
      <Canvas
        camera={{
          position: [6, 4, 8],
          fov: 50,
          near: 0.1,
          far: 50,
        }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        }}
        style={{ width: '100%', height: '100%' }}
        onCreated={({ gl }) => {
          gl.setClearColor('#06060f')
          console.log(
            '%c[POND_CANVAS_3D] %cR3F Canvas initialized — Bioluminescent Pond scene ready',
            'color: #34d399; font-weight: bold;',
            'color: #a1a1aa;'
          )
        }}
      >
        <PondScene pondState={pondState} assets={assets} />
        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          minDistance={4}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2.2}
          target={[0, 0, 0]}
        />
      </Canvas>

      {/* Overlays */}
      <EngineStateOverlay pondState={pondState} />
      <StatsOverlay pondState={pondState} assetCount={assets.length} />

      {/* Error indicator */}
      {error && (
        <div className="absolute bottom-3 left-3 bg-red-950/80 border border-red-800 rounded px-2 py-1 text-[9px] text-red-400 font-mono z-10">
          ⚠ POLLING DEGRADED
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 flex gap-3 text-[9px] font-mono pointer-events-none z-10">
        <span className="flex items-center gap-1 text-sky-400">
          <span className="w-2 h-2 rounded-full bg-sky-400" /> Splash
        </span>
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400" /> Strike
        </span>
        <span className="flex items-center gap-1 text-amber-400">
          <span className="w-2 h-2 rounded-full bg-amber-400" /> Ghost
        </span>
        <span className="flex items-center gap-1 text-violet-400">
          <span className="w-2 h-2 rounded-full bg-violet-400" /> Node
        </span>
      </div>
    </div>
  )
}