'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

// ── Redline Bounding Sphere base geometry (shared mount/runtime truth) ──────
// The mount-time SphereGeometry ALWAYS builds at this fixed base; the runtime
// force-field sync scales it by (liveRadius / base) so the rendered world
// radius equals the live prop exactly. Building the mount geometry from the
// `redlineRadius` prop instead would bake the mount-time radar radius (3.14 at
// the +20% gate) into the mesh while the scale divisor still assumes 3.5 —
// rendering radius²/3.5 (≈11% small at the gate), shrinking the field edge
// from 2.98 → ≈2.63 and pushing e.g. BARRONTRUMP (+31% → orbit 2.67) visually
// outside the XRP Blue field. Keep both sites on this single constant.
const REDLINE_SPHERE_BASE_RADIUS = 3.5

// ── Node visual scale (operator request, 2026-11-12) ───────────────────────
// Every node sphere + its pond rings + volcanic shell are built from
// radius * NODE_RADIUS_SCALE. The multiplier is UNIFORM across all categories,
// so true-mass proportions (radius ⟵ xrp_equivalent cost basis — the
// operator's North-Star rule) stay intact; the system just reads ~20% smaller,
// giving the hotter glow shader room to bloom without nodes colliding at ring
// density. Applied at GEOMETRY level: mesh.scale is overwritten by the pulse
// loop every frame, so scaling there would be futile.
const NODE_RADIUS_SCALE = 0.8

// ── Types ──────────────────────────────────────────────────────────────────
// ── Types ──────────────────────────────────────────────────────────────────

export type NodeState = 'idle' | 'active' | 'alert' | 'critical'

export interface StellarNode {
  id: string
  position: [number, number, number]
  category: string
  value?: number
  label?: string
  state?: NodeState
  /** True-mass radius derived from xrp_equivalent cost basis. Overrides theme category radius when set. */
  radius?: number
  /** Deterministic currency color from getCurrencyColor(). Overrides theme category color when set. */
  color?: string
  /** Opt-in per-node glow multiplier (2026-11-12 operator request): scales the
   *  glow-shader luminance (`uColor * (2.0 + fresnel·1.6)`) that both paints
   *  the sphere face and feeds the UnrealBloom pass its halo. Absent ⇒ 1.0 —
   *  every page/node that doesn't set it renders pixel-identical to the
   *  legacy hot-core glow. The bot page passes 0.5 on its Central Core
   *  Spheres to honor the −50% center-glow ruling. */
  glowScale?: number
  metadata?: Record<string, unknown>
  /** MPT position data for reverse swap nodes. Populated when node represents an active MPT position. */
  mptPosition?: {
    asset: string
    issuer: string
    balance: number
    xrp_equivalent: number | null
    direction: string
    entry_price_xrp: number | null
    current_price_xrp: number | null
    pnl_pct: number | null
    is_reverse_swap: boolean
  }
}

export interface StellarTracer {
  id: string
  from: [number, number, number]
  to: [number, number, number]
  color?: string
  speed?: number
}

export interface GravityWellConfig {
  active: boolean
  intensity: number       // 0..1, drives pulse amplitude and ring brightness
  pulseRate: number       // base pulse frequency in Hz
}

export interface StellarTheme {
  /** Background clear color (hex) */
  background: string
  /** Grid color (hex) */
  grid: string
  /** Ambient particle color (hex) */
  ambientParticle: string
  /** Ambient light color (hex) */
  ambientLight: string
  /** Per-category visual config */
  categories: Record<string, StellarCategoryConfig>
  /** Optional point light at origin */
  coreLight?: {
    color: string
    intensity: number
    distance: number
  }
}

export interface StellarCategoryConfig {
  /** Base color for the node sphere (hex) */
  color: string
  /** Pulse animation speed */
  pulseSpeed: number
  /** Pulse animation amplitude */
  pulseAmp: number
  /** Radius - either a fixed number or a function of the node's value */
  radius: number | ((value: number) => number)
  /** Whether to render pond rings around this category */
  pondRings?: boolean
  /** Whether to render volcanic particle burst */
  volcanicParticles?: boolean
}

export interface PlanktonParticle {
  id: string
  from: [number, number, number]
  to: [number, number, number]
  color?: string
  speed?: number   // 0..1, default 0.3
  size?: number     // default 0.04
}

export interface SurfaceRipple {
  id: string
  center: [number, number, number]
  color?: string
  maxRadius?: number   // default 2.0
  speed?: number       // expansion speed, default 0.8
  lifetime?: number    // seconds before fade, default 3.0
}

export interface ShockwaveEffect {
  id: string
  origin: [number, number, number]
  color?: string
  maxRadius?: number   // default 5.0
  speed?: number       // expansion speed, default 2.0
  lifetime?: number    // seconds before fade, default 2.0
}

export interface KineticTorpedo {
  id: string
  from: [number, number, number]
  to: [number, number, number]
  color?: string
  speed?: number       // 0..1, default 0.5
  size?: number        // default 0.08
}

export interface SwarmParticle {
  id: string
  anchor: [number, number, number]
  color?: string
  count?: number       // particles in this swarm, default 30
  radius?: number      // swarm radius, default 0.8
  speed?: number       // orbit speed, default 0.5
}

export interface GhostTrail {
  id: string
  path: [number, number, number][]  // sequence of positions
  color?: string
  lifetime?: number    // seconds before fade, default 4.0
  width?: number       // line width, default 0.02
}

export interface SmolderingEmber {
  id: string
  anchor: [number, number, number]
  color?: string
  count?: number       // embers in this cluster, default 20
  radius?: number      // cluster radius, default 0.5
  lifetime?: number    // seconds before fade, default 3.0
}

export interface BloatEffect {
  id: string
  target: [number, number, number]
  color?: string
  maxScale?: number    // default 1.8
  lifetime?: number    // seconds, default 2.5
}

export interface MeanReversionForceField {
  id: string
  center: [number, number, number]
  color?: string
  radius?: number      // default 2.0
  intensity?: number   // 0..1, default 0.5
}

export interface SplashSlippageForceField {
  id: string
  center: [number, number, number]
  color?: string
  radius?: number      // default 1.5
  intensity?: number   // 0..1, default 0.4
}

export interface StellarCanvasProps {
  nodes: StellarNode[]
  theme: StellarTheme
  tracers?: StellarTracer[]
  gravityWell?: GravityWellConfig
  planktonParticles?: PlanktonParticle[]
  surfaceRipples?: SurfaceRipple[]
  shockwaves?: ShockwaveEffect[]
  kineticTorpedoes?: KineticTorpedo[]
  swarmParticles?: SwarmParticle[]
  ghostTrails?: GhostTrail[]
  smolderingEmbers?: SmolderingEmber[]
  bloatEffects?: BloatEffect[]
  meanReversionForceFields?: MeanReversionForceField[]
  splashSlippageForceFields?: SplashSlippageForceField[]
  onNodeClick?: (node: StellarNode) => void
  /** Opt-in: DOM micro-ticker chip over the hovered node (label · family · color swatch). Default off — pages that don't pass it keep zero idle cost. */
  showHoverChip?: boolean
  /** Opt-in: per-node chip second-line override. Return a string to replace the family tag (`label · <returned>`); return null to keep the default AMM CORE / BOT RING / ... tag. */
  chipSubtitleOf?: (node: StellarNode) => string | null
  /** Opt-in: per-node extra chip lines, rendered as a stacked pre-line block under the label · meta line (bot-ring LATEST/REVERSE glance rows). Return an array of strings (one per line); return null for no block. */
  chipDetailOf?: (node: StellarNode) => string[] | null
  className?: string

  /** Fraction (0..1) of rotational capital currently allocated. Drives the Redline Bounding Sphere. */
  rotationalCapitalAllocation?: number

  // ── New 3D object data props ──────────────────────────────────────────
  splashRippleData?: { id: string; position: [number, number, number]; radius: number; intensity: number; color: string }[]
  ghostTrailData?: { id: string; pathNodeIds: string[]; decayPhase: string; missedProfitXrp: number; latencyGapMs: number }[]
  dataStreamData?: { id: string; from: string; to: string; volume: number; tradeCount: number }[]
  alertBeaconData?: { id: string; level: 'WARN' | 'ERROR'; message: string; pair?: string }[]
  executionRingData?: { id: string; profitXrp: number; pathNodeIds: string[] }[]
  orderBookDepthData?: { id: string; pair: string; volume: number; tradeCount: number }[]
  capitalFlowData?: { id: string; from: string; to: string; amount: number; profit: number }[]

  // ── Feature flags ─────────────────────────────────────────────────────
  showSplashRipples?: boolean
  showGhostPaths?: boolean
  showGhostTrails?: boolean
  showDataStreams?: boolean
  showPulseWaves?: boolean
  showAlertBeacons?: boolean
  showExecutionRings?: boolean
  showMeshNebula?: boolean
  showQuantumFoam?: boolean
  showOrderBookDepth?: boolean
  showCapitalFlows?: boolean

  // ── Data context props (pass-through for future visual layers) ────────
  pondState?: any
  botData?: any

  // ── Core features ─────────────────────────────────────────────────────
  showGrid?: boolean
  showAmbientParticles?: boolean
  showBloom?: boolean
  showOrbitControls?: boolean
  /** Auto-orbit kill switch (HUD ⟳ toggle, 2026-11-12): flips
   *  controls.autoRotate at runtime via controlsRef — no scene rebuild.
   *  Default true (unchanged behaviour when the prop is absent). */
  autoRotate?: boolean
  showCoreLight?: boolean
  showRing?: boolean
  showPerimeterHud?: boolean
  showTracers?: boolean
  showRedlineSphere?: boolean
  redlineRadius?: number
  /** Y-plane offset of the orbit circle(s) the force-field boundary must meet exactly
   *  (radar's stacked circles ride ±1.0 — the sphere surface intersects each orbit plane
   *  at √(redlineRadius² − offsetY²), i.e. exactly the threshold orbit radius). Default 0. */
  redlinePlaneOffsetY?: number
  /** Force-field mode: the sphere becomes the profit-threshold boundary — visible base
   *  glow, slow breathing, brighten while ring nodes sit inside. Default false keeps the
   *  legacy capital-allocation redline fade (Bot page unchanged). */
  redlineForceFieldMode?: boolean

  // ── Extended features ─────────────────────────────────────────────────
  showSentinelSweepers?: boolean
  showStressTestZone?: boolean
  showGuardianShields?: boolean
  showMacroBaseline?: boolean
  showCalibrationGrid?: boolean
  showWalletAnchor?: boolean
  showLiquidityTide?: boolean
  showMomentumVectors?: boolean
  showFeeVortex?: boolean
  showArbitrageSkeleton?: boolean
  showPathfinderWeb?: boolean
  showReversionZones?: boolean
  showSplashStrikePipeline?: boolean
  showManualPositions?: boolean
  showWhitelistRegistry?: boolean
  showTrancheBoundaries?: boolean
  showAlertRules?: boolean
  showNotificationPulses?: boolean
  showStatusDigest?: boolean
  showMuteOverlay?: boolean
  showGotifyStream?: boolean
  showXamanSignals?: boolean
  showPiCvOverlay?: boolean
  showQuestDbTelemetry?: boolean
  showRippledHealth?: boolean
  showMeshStress?: boolean
  showAdaptiveLiquidity?: boolean
  showWindowCalibration?: boolean
  showOffshoreRig?: boolean
  showWalletSnapshot?: boolean
  showSystemHeartbeat?: boolean
  showConceptOverlay?: boolean
}

// ── Shaders ────────────────────────────────────────────────────────────────

const glowVertexShader = /* glsl */ `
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

const glowFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uPulseSpeed;
  uniform float uPulseAmp;
  uniform float uGlowScale;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    float pulse = 1.0 + sin(uTime * uPulseSpeed) * uPulseAmp * 0.5;
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.5);
    // 2026-11-12 operator request: SOLID nodes with a hot pulsing core.
    // Alpha is fully opaque (1.0) and luminance is pushed above 1.0 so the
    // existing UnrealBloom pass casts the halo — no new postprocessing layers.
    // uGlowScale multiplies that luminance (default 1.0 = legacy glow); the
    // bot page passes 0.5 on its Central Core Spheres to tone the center
    // glow down 50% — the bloom halo dims with it, since bloom is fed by
    // this same over-1.0 luminance.
    vec3 glow = uColor * (2.0 + fresnel * 1.6) * pulse * uGlowScale;
    gl_FragColor = vec4(glow, 1.0);
  }
`

const ringVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const ringFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    float dist = length(vUv - 0.5) * 2.0;
    float ring = smoothstep(0.85, 0.95, dist) * smoothstep(1.0, 0.9, dist);
    float pulse = 1.0 + sin(uTime * 1.5 + dist * 3.0) * 0.15;
    float alpha = ring * 0.35 * pulse;
    gl_FragColor = vec4(uColor, alpha);
  }
`

// ── Gravity Well Shaders ───────────────────────────────────────────────────

const gravityWellVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const gravityWellFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPulseRate;
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    float pulse = 1.0 + sin(uTime * uPulseRate * 6.28318) * uIntensity * 0.4;
    float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.0);
    vec3 glow = uColor * (0.3 + fresnel * 1.2) * pulse;
    float alpha = 0.5 + fresnel * 0.5;
    gl_FragColor = vec4(glow, alpha);
  }
`

// ── State Color Map ────────────────────────────────────────────────────────

const STATE_COLORS: Record<NodeState, string> = {
  idle: '#6b7280',      // gray
  active: '#22c55e',    // green
  alert: '#f59e0b',     // amber
  critical: '#ef4444',  // red
}

// ── Component ──────────────────────────────────────────────────────────────

export default function StellarCanvas({
  nodes,
  theme,
  tracers = [],
  gravityWell,
  planktonParticles = [],
  surfaceRipples = [],
  shockwaves = [],
  kineticTorpedoes = [],
  swarmParticles = [],
  ghostTrails = [],
  smolderingEmbers = [],
  bloatEffects = [],
  meanReversionForceFields = [],
  splashSlippageForceFields = [],
  onNodeClick,
  showHoverChip = false,
  chipSubtitleOf,
  chipDetailOf,
  className = '',
  rotationalCapitalAllocation,
  // ── New 3D object data props ──────────────────────────────────────────
  splashRippleData = [],
  ghostTrailData = [],
  dataStreamData = [],
  alertBeaconData = [],
  executionRingData = [],
  orderBookDepthData = [],
  capitalFlowData = [],
  // ── Feature flags ─────────────────────────────────────────────────────
  showSplashRipples = false,
  showGhostPaths = false,
  showGhostTrails = false,
  showDataStreams = false,
  showPulseWaves = false,
  showAlertBeacons = false,
  showExecutionRings = false,
  showMeshNebula = false,
  showQuantumFoam = false,
  showOrderBookDepth = false,
  showCapitalFlows = false,
  // ── Core features ─────────────────────────────────────────────────────
  showGrid = true,
  showAmbientParticles = true,
  showBloom = true,
  showOrbitControls = true,
  autoRotate = true,
  showCoreLight = true,
  showRing = true,
  showPerimeterHud = true,
  showTracers = true,
  showRedlineSphere = true,
  redlineRadius = 3.5,
  redlinePlaneOffsetY = 0,
  redlineForceFieldMode = false,
  // ── Extended features ─────────────────────────────────────────────────
  showSentinelSweepers = false,
  showStressTestZone = false,
  showGuardianShields = false,
  showMacroBaseline = false,
  showCalibrationGrid = false,
  showWalletAnchor = false,
  showLiquidityTide = false,
  showMomentumVectors = false,
  showFeeVortex = false,
  showArbitrageSkeleton = false,
  showPathfinderWeb = false,
  showReversionZones = false,
  showSplashStrikePipeline = false,
  showManualPositions = false,
  showWhitelistRegistry = false,
  showTrancheBoundaries = false,
  showAlertRules = false,
  showNotificationPulses = false,
  showStatusDigest = false,
  showMuteOverlay = false,
  showGotifyStream = false,
  showXamanSignals = false,
  showPiCvOverlay = false,
  showQuestDbTelemetry = false,
  showRippledHealth = false,
  showMeshStress = false,
  showAdaptiveLiquidity = false,
  showWindowCalibration = false,
  showOffshoreRig = false,
  showWalletSnapshot = false,
  showSystemHeartbeat = false,
  showConceptOverlay = false,
  // ── Data context props (pass-through for future visual layers) ────────
  pondState,
  botData,
}: StellarCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const composerRef = useRef<EffectComposer | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const clockRef = useRef<THREE.Clock>(new THREE.Clock())
  const animFrameRef = useRef<number>(0)
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2())
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster())
  const nodeMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map())
  // Mirrors the live `nodes` prop for imperative listeners registered once in
  // the mount-time effect (click/hover raycast) — the prop array captured in
  // that closure goes stale on every poll rebuild of the mesh map.
  const nodesRef = useRef<StellarNode[]>(nodes)
  // Chip-subtitle resolver lives in a ref for the same reason: the hover
  // chip's listeners are registered once in the mount-time effect, so a prop
  // captured in that closure would go stale on later renders (nodesRef parity).
  const chipSubtitleOfRef = useRef(chipSubtitleOf)
  // Same stale-closure hardening for the opt-in detail-lines resolver.
  const chipDetailOfRef = useRef(chipDetailOf)
  // Carries each node's last VISUAL position across mesh rebuilds so nodes
  // glide (lerp) to their new targets instead of teleporting on data refresh.
  const nodeGlideFromRef = useRef<Map<string, THREE.Vector3>>(new Map())
  const pondRingsRef = useRef<THREE.Mesh[]>([])
  const volcanicParticlesRef = useRef<THREE.Points[]>([])
  const particleSystemRef = useRef<THREE.Points | null>(null)
  const tracerLinesRef = useRef<Map<string, THREE.Line>>(new Map())
  const tracerDataRef = useRef<StellarTracer[]>([])

  // ── Plankton Particles Refs ──────────────────────────────────────────────
  const planktonParticlesRef = useRef<THREE.Points | null>(null)
  const planktonDataRef = useRef<PlanktonParticle[]>([])
  const planktonProgressRef = useRef<Float32Array>(new Float32Array(0))

  // ── Surface Ripple Refs ──────────────────────────────────────────────────
  const surfaceRippleRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    born: number
    lifetime: number
    maxRadius: number
    speed: number
  }>>(new Map())

  // ── Shockwave Refs ────────────────────────────────────────────────────────
  const shockwaveRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    born: number
    lifetime: number
    maxRadius: number
    speed: number
  }>>(new Map())

  // ── Kinetic Torpedo Refs ─────────────────────────────────────────────────
  const torpedoRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    from: THREE.Vector3
    to: THREE.Vector3
    speed: number
  }>>(new Map())

  // ── Swarm Particles Refs ────────────────────────────────────────────────
  const swarmRefs = useRef<Map<string, {
    points: THREE.Points
    anchor: THREE.Vector3
    radius: number
    speed: number
    offsets: Float32Array  // per-particle phase offsets
  }>>(new Map())

  // ── Execution Ring Refs ──────────────────────────────────────────────────
  const executionRingRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    born: number
    lifetime: number
    maxRadius: number
  }>>(new Map())

  // ── Ghost Trail Refs ────────────────────────────────────────────────────
  const ghostTrailRefs = useRef<Map<string, {
    line: THREE.Line
    born: number
    lifetime: number
  }>>(new Map())

  // ── Smoldering Embers Refs ───────────────────────────────────────────────
  const smolderingEmbersRefs = useRef<Map<string, {
    points: THREE.Points
    born: number
    lifetime: number
  }>>(new Map())

  // ── Bloat Effect Refs ───────────────────────────────────────────────────
  const bloatRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    born: number
    lifetime: number
    maxScale: number
    baseScale: number
  }>>(new Map())

  // ── Mean Reversion Force Field Refs ─────────────────────────────────────
  const meanReversionFFRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    intensity: number
  }>>(new Map())

  // ── Splash Slippage Force Field Refs ─────────────────────────────────────
  const splashSlippageFFRefs = useRef<Map<string, {
    mesh: THREE.Mesh
    intensity: number
  }>>(new Map())

  // ── Redline Bounding Sphere Refs ─────────────────────────────────────────
  const redlineSphereRef = useRef<THREE.Mesh | null>(null)
  const redlineAllocationRef = useRef<number>(0)
  // Force-field mode state (radar profit-threshold boundary, 2026-11-06). The
  // geometry stays the base radius (3.5) built once at mount; the LIVE size rides
  // a scale factor ref so slider drags resize the field without rebuilding the
  // scene (the mount effect deps are []). orbitRadius is the plane-corrected
  // threshold circle the boundary must meet exactly.
  const redlineFFRef = useRef({
    forceField: false,
    baseScale: 1,
    orbitRadius: 3.5,
  })

  // ── Mesh Nebula Refs ────────────────────────────────────────────────────
  const meshNebulaRef = useRef<THREE.Points | null>(null)

  // ── Quantum Foam Refs ────────────────────────────────────────────────────
  const quantumFoamRef = useRef<THREE.Points | null>(null)
  const quantumFoamPhasesRef = useRef<Float32Array>(new Float32Array(0))

  // ── Gravity Well Refs ────────────────────────────────────────────────────
  const gravityWellGroupRef = useRef<THREE.Group | null>(null)
  const gravityWellCoreRef = useRef<THREE.Mesh | null>(null)
  const gravityWellRingsRef = useRef<THREE.Mesh[]>([])
  const gravityWellParticlesRef = useRef<THREE.Points | null>(null)
  const gravityWellConfigRef = useRef<GravityWellConfig | undefined>(undefined)

  // ── Init Scene ──────────────────────────────────────────────────────────

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Scene
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(theme.background)
    scene.fog = new THREE.FogExp2(theme.background, 0.00015)
    sceneRef.current = scene

    // Camera
    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    )
    camera.position.set(0, 6, 10)
    camera.lookAt(0, 0, 0)
    cameraRef.current = camera

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // Post-processing
    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.5,
      0.4,
      0.85,
    )
    composer.addPass(bloomPass)
    composerRef.current = composer

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 3
    controls.maxDistance = 20
    controls.maxPolarAngle = Math.PI * 0.7
    controls.minPolarAngle = Math.PI * 0.25
    controls.target.set(0, -1, 0)
    // Auto-orbit defaults ON; the bot-page HUD ⟳ toggle flips this flag live
    // via the dedicated sync effect below — controlsRef persists across renders.
    controls.autoRotate = autoRotate
    controls.autoRotateSpeed = 0.15
    controlsRef.current = controls

    // ── Ambient Particles ─────────────────────────────────────────────────
const particleCount = 2400 // 2026-11-12 operator request: richer ambient field (was 1000)
const particlePositions = new Float32Array(particleCount * 3)
const particleSizes = new Float32Array(particleCount)
for (let i = 0; i < particleCount; i++) {
  const theta = Math.random() * Math.PI * 2
  const phi = Math.acos(2 * Math.random() - 1)
  
  // 2026-11-12: spread out to radius 9 (was 5) so the ambient field wraps the
  // whole system shell, not just the node cluster
  const r = 3.0 + Math.pow(Math.random(), 2.5) * 6.0 
  
  particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
  
  // Removed the '- 1' offset so it centers vertically at 0
  particlePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) 
  
  particlePositions[i * 3 + 2] = r * Math.cos(phi)
  particleSizes[i] = Math.random() * 0.055 + 0.012
}

    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1))

    const particleMat = new THREE.PointsMaterial({
      color: theme.ambientParticle,
      size: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.4,
    })

    const particles = new THREE.Points(particleGeo, particleMat)
    scene.add(particles)
    particleSystemRef.current = particles

    // ── Grid Floor (opt-in via showGrid) ─────────────────────────────────
    // 2026-11-12 operator request: the bot page turns the polar floor OFF so
    // the scene reads as a true floating galaxy (the light-blue grid ring at
    // y=-4 was breaking the space illusion). showGrid=false builds and adds
    // nothing; radar/legacy pages keep it explicitly true. gridHelper has no
    // later references (no dispose path to break).
    if (showGrid) {
      const gridHelper = new THREE.PolarGridHelper(12, 48, 32, 128, theme.grid, theme.grid)
      gridHelper.position.y = -4
      scene.add(gridHelper)
    }

    // ── Ambient Light ────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(theme.ambientLight, 0.5))

    // ── Core Point Light ─────────────────────────────────────────────────
    if (theme.coreLight) {
      const coreLight = new THREE.PointLight(
        theme.coreLight.color,
        theme.coreLight.intensity,
        theme.coreLight.distance,
        1.5,
      )
      coreLight.position.set(0, -2, 0)
      scene.add(coreLight)
    }

    // ── Gravity Well ─────────────────────────────────────────────────────
    const gwGroup = new THREE.Group()
    gwGroup.position.set(0, 0, 0)
    gwGroup.visible = true
    scene.add(gwGroup)
    gravityWellGroupRef.current = gwGroup

    // Core sphere
    const coreGeo = new THREE.SphereGeometry(0.10, 48, 48)
    const coreMat = new THREE.ShaderMaterial({
      vertexShader: gravityWellVertexShader,
      fragmentShader: gravityWellFragmentShader,
      uniforms: {
        uColor: { value: new THREE.Color('#1d75f9') },
        uTime: { value: 0 },
        uIntensity: { value: 1.5 },
        uPulseRate: { value: 1.0 },
      },
      transparent: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    gwGroup.add(coreMesh)
    gravityWellCoreRef.current = coreMesh

    // Accretion disk rings
    const ringColors = ['#1d75f9', '#3b82f6', '#93c5fd']
    const rings: THREE.Mesh[] = []
    for (let i = 0; i < 5; i++) {
      const ringRadius = 0.18 + i * 0.12
      const ringGeo = new THREE.TorusGeometry(ringRadius, 0.02, 16, 96)
      const ringMat = new THREE.ShaderMaterial({
        vertexShader: ringVertexShader,
        fragmentShader: ringFragmentShader,
        uniforms: {
          uColor: { value: new THREE.Color(ringColors[i % ringColors.length]) },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = Math.PI / 2 + (i * Math.PI) / 10
      gwGroup.add(ring)
      rings.push(ring)
    }
    gravityWellRingsRef.current = rings

    // Orbiting particles
    const orbitCount = 100 // Reduced from 800 to 100 for performance
    const orbitPositions = new Float32Array(orbitCount * 3)
    for (let i = 0; i < orbitCount; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = 1.2 + Math.random() * 1.5 // Random radius between 1.2 and 2.7
      const height = (Math.random() - 0.5) * 1.5 // Random height between -0.75 and 0.75
      orbitPositions[i * 3] = Math.cos(angle) * radius
      orbitPositions[i * 3 + 1] = height
      orbitPositions[i * 3 + 2] = Math.sin(angle) * radius
    }
    const orbitGeo = new THREE.BufferGeometry()
    orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitPositions, 3))
    const orbitMat = new THREE.PointsMaterial({
      color: '#1d75f9',
      size: 0.02,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.5,
    })
    const orbitPoints = new THREE.Points(orbitGeo, orbitMat)
    gwGroup.add(orbitPoints)
    gravityWellParticlesRef.current = orbitPoints

    // ── Redline Bounding Sphere — the Force Field (2026-11-12 operator-approved:
    // Canonical XRP Blue #00A8FF — lineage began red, was force-field purple #cf06f7)──
    // Holographic bounding sphere that will be the Force Field mentioned in
    // concept.md. The sphere's size will be connected to the threshold
    // scale in the left sidebar.
    // GEOMETRY BASE IS FIXED (REDLINE_SPHERE_BASE_RADIUS) — deliberate. The
    // force-field sync scales this mesh by liveRadius / base at runtime, so
    // building from the mount-time `redlineRadius` prop would poison the
    // ratio (world radius = prop²/3.5) and shrink the radar field. Legacy
    // pages pass 3.5 and are pixel-identical; radar slider drags stay
    // ref-only (zero scene rebuilds).
    if (showRedlineSphere) {
      const rlRadius = REDLINE_SPHERE_BASE_RADIUS
      const redlineGeo = new THREE.SphereGeometry(rlRadius, 64, 64)
      const redlineMat = new THREE.MeshBasicMaterial({
        color: '#00A8FF', // Canonical XRP Blue — operator-approved 2026-11-12 (red → purple #cf06f7 → blue)
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: true,
      })
      const redlineSphere = new THREE.Mesh(redlineGeo, redlineMat)
      redlineSphere.position.set(0, 0, 0)
      redlineSphere.visible = true
      scene.add(redlineSphere)
      redlineSphereRef.current = redlineSphere
    }

    // ── Resize Handler ───────────────────────────────────────────────────
    const handleResize = () => {
      if (!containerRef.current || !cameraRef.current || !rendererRef.current || !composerRef.current) return
      const w = containerRef.current.clientWidth
      const h = containerRef.current.clientHeight
      cameraRef.current.aspect = w / h
      cameraRef.current.updateProjectionMatrix()
      rendererRef.current.setSize(w, h)
      composerRef.current.setSize(w, h)
    }
    window.addEventListener('resize', handleResize)

    // ── Click Handler ────────────────────────────────────────────────────
    const handleClick = (event: MouseEvent) => {
      if (!containerRef.current || !cameraRef.current || !onNodeClick) return
      const rect = containerRef.current.getBoundingClientRect()
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current)
      const meshes = Array.from(nodeMeshesRef.current.values())
      const intersects = raycasterRef.current.intersectObjects(meshes)

      if (intersects.length > 0) {
        const clickedMesh = intersects[0].object as THREE.Mesh
        for (const [id, mesh] of nodeMeshesRef.current) {
          if (mesh === clickedMesh) {
            const node = nodesRef.current.find((n) => n.id === id)
            if (node) onNodeClick(node)
            break
          }
        }
      }
    }
    container.addEventListener('click', handleClick)

    // ── Hover Chip (opt-in DOM micro-ticker over the hovered node) ────────
    // Built imperatively OUTSIDE React state: pointermove fires far too fast
    // for a re-render per event. Swatch mirrors the node color so the color
    // vs HUD glance needs no click; raycast reuses the same Raycaster/mouse
    // pair as the click handler.
    let chipEl: HTMLDivElement | null = null
    let chipSwatchEl: HTMLSpanElement | null = null
    let chipLabelEl: HTMLSpanElement | null = null
    let chipMetaEl: HTMLSpanElement | null = null
    let chipDetailEl: HTMLDivElement | null = null

    const nodeCategoryTag = (node: StellarNode): string => {
      const circle = node.metadata?.circle
      if (typeof circle === 'string' && circle.length > 0) {
        return circle === 'bot-top' ? 'BOT RING' : circle === 'manual-bottom' ? 'MANUAL RING' : circle.toUpperCase()
      }
      if (node.id.startsWith('amm-')) return 'AMM CORE'
      return node.category.toUpperCase()
    }

    if (showHoverChip) {
      chipEl = document.createElement('div')
      chipEl.style.cssText = [
        'position: absolute',
        'display: none',
        'pointer-events: none',
        'z-index: 5',
        'font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        'font-size: 10px',
        'letter-spacing: 0.12em',
        'text-transform: uppercase',
        'color: #e4e4e7',
        'background: rgba(9, 9, 11, 0.85)',
        'border: 1px solid rgba(82, 82, 91, 0.8)',
        'border-radius: 4px',
        'padding: 4px 7px',
        'white-space: nowrap',
        'backdrop-filter: blur(4px)',
      ].join(';')
      chipSwatchEl = document.createElement('span')
      chipSwatchEl.style.cssText =
        'display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:6px;vertical-align:middle;background:#6b7280'
      chipLabelEl = document.createElement('span')
      chipLabelEl.style.color = '#f4f4f5'
      chipMetaEl = document.createElement('span')
      chipMetaEl.style.cssText =
        'color:#8f8f98;margin-left:7px;padding-left:7px;border-left:1px solid rgba(113,113,122,0.45)'
      // Stacked detail block (opt-in chipDetailOf): pre-line so a joined
      // '\n'-string breaks into one line per entry; hidden unless the
      // resolver returns lines for the hovered node.
      chipDetailEl = document.createElement('div')
      chipDetailEl.style.cssText =
        'display:none;white-space:pre-line;margin-top:3px;padding-top:3px;border-top:1px solid rgba(113,113,122,0.35);color:#a1a1aa;font-size:9px;letter-spacing:0.06em'
      chipEl.appendChild(chipSwatchEl)
      chipEl.appendChild(chipLabelEl)
      chipEl.appendChild(chipMetaEl)
      chipEl.appendChild(chipDetailEl)
      container.appendChild(chipEl)
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!chipEl || !containerRef.current || !cameraRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current)
      const meshes = Array.from(nodeMeshesRef.current.values())
      const intersects = raycasterRef.current.intersectObjects(meshes)

      if (intersects.length > 0) {
        const hoverMesh = intersects[0].object as THREE.Mesh
        let hoverId: string | null = null
        for (const [id, mesh] of nodeMeshesRef.current) {
          if (mesh === hoverMesh) {
            hoverId = id
            break
          }
        }
        const hovered = hoverId ? nodesRef.current.find((n) => n.id === hoverId) : null
        if (hovered) {
          if (chipSwatchEl) chipSwatchEl.style.background = hovered.color ?? '#6b7280'
          if (chipLabelEl) chipLabelEl.textContent = hovered.label ?? hovered.id
          // Per-node subtitle override wins; null falls back to the family
          // tag (AMM CORE / BOT RING / ...) via the live resolver ref.
          if (chipMetaEl)
            chipMetaEl.textContent =
              chipSubtitleOfRef.current?.(hovered) ?? nodeCategoryTag(hovered)
          // Per-node extra detail lines (bot-ring LATEST/REVERSE glance
          // rows, 2026-10-25): resolved through the live ref (same
          // staleness pattern as the subtitle); absent/null → hidden.
          if (chipDetailEl) {
            const detailLines = chipDetailOfRef.current?.(hovered) ?? null
            if (detailLines && detailLines.length > 0) {
              chipDetailEl.textContent = detailLines.join('\n')
              chipDetailEl.style.display = 'block'
            } else {
              chipDetailEl.style.display = 'none'
            }
          }

          // Show first — offsetWidth/Height measure only when visible — then
          // clamp: flip below the cursor when pinched against the top edge,
          // flip left when pinched against the right edge.
          chipEl.style.display = 'block'
          const cw = chipEl.offsetWidth
          const ch = chipEl.offsetHeight
          const cx = event.clientX - rect.left
          const cy = event.clientY - rect.top
          let x = cx + 14
          let y = cy - ch - 12
          if (x + cw > rect.width - 8) x = cx - cw - 14
          if (y < 8) y = cy + 14
          chipEl.style.left = `${Math.max(8, x)}px`
          chipEl.style.top = `${Math.max(8, y)}px`

          // Pointer cursor only when not orbit-dragging so the grab/grabbing
          // affordance survives drags; inline style overrides the base class.
          if (event.buttons === 0) container.style.cursor = 'pointer'
          return
        }
      }
      chipEl.style.display = 'none'
      if (event.buttons === 0) container.style.cursor = ''
    }

    const handlePointerLeave = () => {
      if (!chipEl) return
      chipEl.style.display = 'none'
      container.style.cursor = ''
    }

    if (showHoverChip) {
      container.addEventListener('pointermove', handlePointerMove)
      container.addEventListener('pointerleave', handlePointerLeave)
    }

    // ── Animation Loop ──────────────────────────────────────────────────
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate)

      const time = clockRef.current.getElapsedTime()

      controlsRef.current?.update()

      // Animate ambient particles
      if (particleSystemRef.current) {
        particleSystemRef.current.rotation.y += 0.0003
        particleSystemRef.current.rotation.x += 0.0001
      }

      // Animate mesh nebula (slow rotation)
      if (meshNebulaRef.current) {
        meshNebulaRef.current.rotation.y += 0.00015
        meshNebulaRef.current.rotation.x += 0.00005
      }

      // Animate quantum foam (shimmering opacity + subtle rotation)
      if (quantumFoamRef.current) {
        const foamMat = quantumFoamRef.current.material as THREE.PointsMaterial
        foamMat.opacity = 0.25 + Math.sin(time * 3.5) * 0.10
        quantumFoamRef.current.rotation.y += 0.0004
        quantumFoamRef.current.rotation.x += 0.0002
      }

      // Animate node pulsing + state-based color shifting
      // Reads directly from mesh.userData — zero array lookups, no stale closure
      nodeMeshesRef.current.forEach((mesh) => {
        // Glide toward the target position (radial PnL gauge movement)
        const glideTarget = mesh.userData.glideTarget as THREE.Vector3 | undefined
        if (glideTarget && mesh.position.distanceToSquared(glideTarget) > 1e-8) {
          mesh.position.lerp(glideTarget, 0.08)
        }

        const { pulseSpeed, pulseAmp, state, color } = mesh.userData as {
          pulseSpeed: number
          pulseAmp: number
          state: NodeState
          color: string
        }

        const scale = 1 + Math.sin(time * pulseSpeed) * pulseAmp
        mesh.scale.setScalar(scale)

        const mat = mesh.material as THREE.ShaderMaterial
        if (mat.uniforms) {
          mat.uniforms.uTime.value = time

          const stateColor = new THREE.Color(STATE_COLORS[state] || STATE_COLORS.idle)
          const baseColor = new THREE.Color(color)

          if (state === 'idle') {
            mat.uniforms.uColor.value = baseColor
          } else if (state === 'active') {
            mat.uniforms.uColor.value = baseColor.clone().lerp(stateColor, 0.3)
          } else if (state === 'alert') {
            const alertBlend = 0.4 + Math.sin(time * 3.0) * 0.2
            mat.uniforms.uColor.value = baseColor.clone().lerp(stateColor, alertBlend)
          } else if (state === 'critical') {
            const criticalBlend = 0.5 + Math.sin(time * 6.0) * 0.3
            mat.uniforms.uColor.value = baseColor.clone().lerp(stateColor, criticalBlend)
          }
        }
      })

      // Animate pond rings (only if feature is enabled)
      if (showRing) {
        pondRingsRef.current.forEach((ring) => {
          const mat = ring.material as THREE.ShaderMaterial
          if (mat.uniforms) {
            mat.uniforms.uTime.value = time
          }
          ring.rotation.z += 0.002
        })
      }

      // Animate volcanic particles
      volcanicParticlesRef.current.forEach((pts) => {
        pts.rotation.y += 0.005
        pts.rotation.x += 0.003
      })

      // Animate tracer lines (pulse opacity)
      tracerLinesRef.current.forEach((line, id) => {
        const tracer = tracerDataRef.current.find((t) => t.id === id)
        const speed = tracer?.speed ?? 1.5
        const pulse = 0.3 + Math.sin(time * speed) * 0.2
        const mat = line.material as THREE.LineBasicMaterial
        mat.opacity = pulse
      })

      // Animate plankton particles (drift from → to, loop)
      const planktonPts = planktonParticlesRef.current
      if (planktonPts) {
        const data = planktonDataRef.current
        const progress = planktonProgressRef.current
        const posAttr = planktonPts.geometry.getAttribute('position') as THREE.BufferAttribute
        const posArray = posAttr.array as Float32Array

        for (let i = 0; i < data.length; i++) {
          const p = data[i]
          const speed = p.speed ?? 0.3
          // Advance progress
          progress[i] += speed * 0.003
          if (progress[i] > 1.0) progress[i] -= 1.0

          const t = progress[i]
          posArray[i * 3] = p.from[0] + (p.to[0] - p.from[0]) * t
          posArray[i * 3 + 1] = p.from[1] + (p.to[1] - p.from[1]) * t
          posArray[i * 3 + 2] = p.from[2] + (p.to[2] - p.from[2]) * t
        }
        posAttr.needsUpdate = true
      }

      // Animate surface ripples (expand radius, fade, remove when expired)
      surfaceRippleRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age > entry.lifetime) {
          scene.remove(entry.mesh)
          entry.mesh.geometry.dispose()
          ;(entry.mesh.material as THREE.Material).dispose()
          surfaceRippleRefs.current.delete(id)
          return
        }

        const progress = age / entry.lifetime
        const currentRadius = progress * entry.maxRadius
        const fade = 1.0 - progress

        // Scale the torus to the current radius
        entry.mesh.scale.setScalar(currentRadius / 0.5) // 0.05 is the base torus radius
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.7 * fade
      })

      // Animate shockwaves (expand ring, fade, remove when expired)
      shockwaveRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age > entry.lifetime) {
          scene.remove(entry.mesh)
          entry.mesh.geometry.dispose()
          ;(entry.mesh.material as THREE.Material).dispose()
          shockwaveRefs.current.delete(id)
          return
        }

        const progress = age / entry.lifetime
        const currentRadius = progress * entry.maxRadius
        const fade = 1.0 - progress

        entry.mesh.scale.setScalar(currentRadius / 0.05)
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.8 * fade
      })

      // Animate execution rings (expand ring, fade, remove when expired)
      executionRingRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age >= entry.lifetime) {
          scene.remove(entry.mesh)
          entry.mesh.geometry.dispose()
          ;(entry.mesh.material as THREE.Material).dispose()
          executionRingRefs.current.delete(id)
          return
        }

        const progress = age / entry.lifetime
        const currentRadius = progress * entry.maxRadius
        const fade = 1.0 - progress

        entry.mesh.scale.setScalar(currentRadius / 0.05)
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.9 * fade
      })

      // Animate kinetic torpedoes (move from → to, loop back)
      torpedoRefs.current.forEach((entry, id) => {
        const t = (time * entry.speed) % 1.0
        entry.mesh.position.lerpVectors(entry.from, entry.to, t)
      })

      // Animate swarm particles (orbit around anchor)
      swarmRefs.current.forEach((entry, id) => {
        const posAttr = entry.points.geometry.getAttribute('position') as THREE.BufferAttribute
        const posArray = posAttr.array as Float32Array
        const count = posArray.length / 3

        for (let i = 0; i < count; i++) {
          const phase = entry.offsets[i]
          const angle = time * entry.speed * 2.0 + phase * Math.PI * 2
          const r = entry.radius * (0.5 + phase * 0.5)
          const height = Math.sin(time * entry.speed + phase * 3.0) * entry.radius * 0.6

          posArray[i * 3] = entry.anchor.x + Math.cos(angle) * r
          posArray[i * 3 + 1] = entry.anchor.y + height
          posArray[i * 3 + 2] = entry.anchor.z + Math.sin(angle) * r
        }
        posAttr.needsUpdate = true
      })

      // Animate ghost trails (fade out over lifetime)
      ghostTrailRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age > entry.lifetime) {
          scene.remove(entry.line)
          entry.line.geometry.dispose()
          ;(entry.line.material as THREE.Material).dispose()
          ghostTrailRefs.current.delete(id)
          return
        }
        const fade = 1.0 - age / entry.lifetime
        const mat = entry.line.material as THREE.LineBasicMaterial
        mat.opacity = 0.6 * fade
      })

      // Animate smoldering embers (fade out, drift upward)
      smolderingEmbersRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age > entry.lifetime) {
          scene.remove(entry.points)
          entry.points.geometry.dispose()
          ;(entry.points.material as THREE.Material).dispose()
          smolderingEmbersRefs.current.delete(id)
          return
        }
        const fade = 1.0 - age / entry.lifetime
        const mat = entry.points.material as THREE.PointsMaterial
        mat.opacity = 0.5 * fade
        // Drift upward
        entry.points.position.y += 0.003
      })

      // Animate bloat effects (scale up then fade)
      bloatRefs.current.forEach((entry, id) => {
        const age = time - entry.born
        if (age > entry.lifetime) {
          scene.remove(entry.mesh)
          entry.mesh.geometry.dispose()
          ;(entry.mesh.material as THREE.Material).dispose()
          bloatRefs.current.delete(id)
          return
        }
        const progress = age / entry.lifetime
        const scale = entry.baseScale + (entry.maxScale - entry.baseScale) * progress
        entry.mesh.scale.setScalar(scale)
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.6 * (1.0 - progress)
      })

      // Animate mean reversion force fields (pulse sphere)
      meanReversionFFRefs.current.forEach((entry, id) => {
        const pulse = 1.0 + Math.sin(time * 2.0) * entry.intensity * 0.15
        entry.mesh.scale.setScalar(pulse)
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.08 + entry.intensity * 0.12
      })

      // Animate splash slippage force fields (pulse sphere)
      splashSlippageFFRefs.current.forEach((entry, id) => {
        const pulse = 1.0 + Math.sin(time * 3.5) * entry.intensity * 0.2
        entry.mesh.scale.setScalar(pulse)
        const mat = entry.mesh.material as THREE.MeshBasicMaterial
        mat.opacity = 0.06 + entry.intensity * 0.1
      })

      // ── Animate XRP Blue (Redline) Bounding Sphere ──────────────────────────────
      const redlineSphere = redlineSphereRef.current
      const redlineFF = redlineFFRef.current
      if (redlineSphere && redlineFF.forceField) {
        // Force-field mode (radar): the sphere IS the profit-threshold boundary.
        // Visible base glow + slow breathing; brightens while ring nodes sit inside
        // the boundary (past the arm gate). Size follows the live threshold scale.
        let occupied = false
        if (redlineFF.orbitRadius > 0) {
          for (const n of nodesRef.current) {
            const meta = n.metadata as { circle?: string } | undefined
            const circle = meta?.circle
            // 2026-11-06: include bot-ring nodes — their orbit radius IS the
            // flip-flop PnL, so force-field occupancy/pulse arms exactly when
            // a ring node crosses the XRP Blue field edge (the lock gate).
            if (circle !== 'bot-top' && circle !== 'manual-bottom' && circle !== 'bot-ring') continue
            const px = n.position?.[0] ?? 0
            const pz = n.position?.[2] ?? 0
            if (Math.sqrt(px * px + pz * pz) < redlineFF.orbitRadius) {
              occupied = true
              break
            }
          }
        }
        const ffMat = redlineSphere.material as THREE.MeshBasicMaterial
        // 2026-11-12 operator request: force field ~50% dimmer (0.10/0.035/0.12/0.04 → half)
        ffMat.opacity =
          0.05 +
          Math.sin(time * 0.9) * 0.0175 +
          (occupied ? 0.06 + Math.sin(time * 2.2) * 0.02 : 0)
        // Gentle breathing on top of the live threshold scale
        redlineSphere.scale.setScalar(redlineFF.baseScale * (1 + Math.sin(time * 1.6) * 0.012))
      } else if (redlineSphere) {
        const allocation = redlineAllocationRef.current
        // Threshold: illuminate when allocation exceeds 80% of the 20% limit
        // i.e., when rotational capital allocation > 0.16 (16% of total)
        const threshold = 0.16
        const dangerRatio = Math.max(0, Math.min(1, (allocation - threshold) / (0.20 - threshold)))

        // Subtle base pulse even when below threshold
        // 2026-11-12 operator request: force field ~50% dimmer here too (0.02/0.01 → half; the "purple" wording predates the same-day XRP Blue recolor)
        const basePulse = 0.01 + Math.sin(time * 0.8) * 0.005
        // High-contrast red illumination when pushing against the limit
        const redOpacity = basePulse + dangerRatio * (0.175 + Math.sin(time * 3.0) * 0.05)

        const mat = redlineSphere.material as THREE.MeshBasicMaterial
        mat.opacity = redOpacity

        // Subtle scale pulse when in danger zone
        const scalePulse = 1.0 + dangerRatio * Math.sin(time * 2.5) * 0.03
        redlineSphere.scale.setScalar(scalePulse)
      }

      // ── Animate Gravity Well ───────────────────────────────────────────
      const gwGroup = gravityWellGroupRef.current
      const gwConfig = gravityWellConfigRef.current
      if (gwGroup && gwConfig?.active) {
        gwGroup.visible = true

        // Core pulse
        const core = gravityWellCoreRef.current
        if (core) {
          const mat = core.material as THREE.ShaderMaterial
          if (mat.uniforms) {
            mat.uniforms.uTime.value = time
            mat.uniforms.uIntensity.value = gwConfig.intensity
            mat.uniforms.uPulseRate.value = gwConfig.pulseRate
          }
          const coreScale = 1 + Math.sin(time * gwConfig.pulseRate * Math.PI * 2) * gwConfig.intensity * 0.3
          core.scale.setScalar(coreScale)
        }

        // Accretion disk rings
        gravityWellRingsRef.current.forEach((ring, i) => {
          const mat = ring.material as THREE.ShaderMaterial
          if (mat.uniforms) {
            mat.uniforms.uTime.value = time
          }
          ring.rotation.z += 0.003 + i * 0.0005
          ring.rotation.x += 0.001 * (i % 2 === 0 ? 1 : -1)
        })

        // Orbiting particles
        const orbitPts = gravityWellParticlesRef.current
        if (orbitPts) {
          orbitPts.rotation.y += 0.008 * gwConfig.intensity
          orbitPts.rotation.x += 0.003 * gwConfig.intensity
          const orbitMat = orbitPts.material as THREE.PointsMaterial
          orbitMat.opacity = 0.2 + gwConfig.intensity * 0.5
        }
      } else if (gwGroup) {
        gwGroup.visible = false
      }

      composerRef.current?.render()
    }
    animate()

    // ── Cleanup ──────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(animFrameRef.current)
      window.removeEventListener('resize', handleResize)
      container.removeEventListener('click', handleClick)
      container.removeEventListener('pointermove', handlePointerMove)
      container.removeEventListener('pointerleave', handlePointerLeave)
      if (chipEl && chipEl.parentNode) {
        chipEl.parentNode.removeChild(chipEl)
      }

      // Dispose gravity well
      const gwGroup = gravityWellGroupRef.current
      if (gwGroup) {
        gwGroup.traverse((child) => {
          if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
            child.geometry.dispose()
            ;(child.material as THREE.Material).dispose()
          }
        })
        scene.remove(gwGroup)
      }

      renderer.dispose()
      composer.dispose()
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement)
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Update Redline Allocation ────────────────────────────────────────────

  useEffect(() => {
    redlineAllocationRef.current = rotationalCapitalAllocation ?? 0
  }, [rotationalCapitalAllocation])

  // ── Force-field threshold sync (radar) ───────────────────────────────────
  // The sphere's LIVE size + mode ride refs so the animate loop reads truth per
  // frame with zero React re-renders and no scene rebuild. orbitRadius is the
  // plane-corrected threshold circle: the sphere surface meets the orbit plane
  // exactly at this radius, so a node crosses the XRP Blue boundary precisely when
  // its profit hits the arm threshold.
  useEffect(() => {
    const radius = Math.max(0.5, redlineRadius)
    const inner = Math.max(radius * radius - redlinePlaneOffsetY * redlinePlaneOffsetY, 0.04)
    redlineFFRef.current = {
      forceField: redlineForceFieldMode,
      baseScale: radius / REDLINE_SPHERE_BASE_RADIUS, // mount geometry builds at exactly this base — see mount block
      orbitRadius: Math.sqrt(inner),
    }
  }, [redlineRadius, redlinePlaneOffsetY, redlineForceFieldMode])

  // ── Auto-rotate sync (HUD ⟳ toggle, 2026-11-12) ──────────────────────────
  // The right HUD flips this flag at runtime; the mount effect registered the
  // controls once, so sync via ref-write — no scene rebuild, no React churn.
  // Guard the null case (controls only exist when showOrbitControls is on).
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate
    }
  }, [autoRotate])

  // ── Mirror live nodes for imperative listeners ───────────────────────────

  useEffect(() => {
    nodesRef.current = nodes
    chipSubtitleOfRef.current = chipSubtitleOf
    chipDetailOfRef.current = chipDetailOf
  }, [nodes, chipSubtitleOf, chipDetailOf])

  // ── Mesh Nebula ──────────────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove existing nebula
    if (meshNebulaRef.current) {
      scene.remove(meshNebulaRef.current)
      meshNebulaRef.current.geometry.dispose()
      ;(meshNebulaRef.current.material as THREE.Material).dispose()
      meshNebulaRef.current = null
    }

    if (!showMeshNebula) return

    // Create a large-scale particle nebula near core
    const nebulaCount = 600 // Reduced from 1200 to 600 for performance
    const nebulaPositions = new Float32Array(nebulaCount * 3)
    const nebulaColors = new Float32Array(nebulaCount * 3)

    // Nebula color palette: deep blues, purples, teals
    const palette = [
      new THREE.Color('#1e3a5f'), // deep navy
      new THREE.Color('#2d1b69'), // deep purple
      new THREE.Color('#0f4c5c'), // deep teal
      new THREE.Color('#3b1f6e'), // violet
      new THREE.Color('#1a3a4a'), // dark cyan
      new THREE.Color('#4a1a6b'), // plum
    ]

    for (let i = 0; i < nebulaCount; i++) {
      // Spherical distribution with some clustering
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = 8 + Math.random() * 12 // large radius, behind the main field

      nebulaPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      nebulaPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) - 1
      nebulaPositions[i * 3 + 2] = r * Math.cos(phi)

      const color = palette[Math.floor(Math.random() * palette.length)]
      nebulaColors[i * 3] = color.r
      nebulaColors[i * 3 + 1] = color.g
      nebulaColors[i * 3 + 2] = color.b
    }

    const nebulaGeo = new THREE.BufferGeometry()
    nebulaGeo.setAttribute('position', new THREE.BufferAttribute(nebulaPositions, 3))
    nebulaGeo.setAttribute('color', new THREE.BufferAttribute(nebulaColors, 3))

    const nebulaMat = new THREE.PointsMaterial({
      size: 0.05,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.25,
    })

    const nebulaPoints = new THREE.Points(nebulaGeo, nebulaMat)
    scene.add(nebulaPoints)
    meshNebulaRef.current = nebulaPoints
  }, [showMeshNebula])

  // ── Quantum Foam ──────────────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove existing quantum foam
    if (quantumFoamRef.current) {
      scene.remove(quantumFoamRef.current)
      quantumFoamRef.current.geometry.dispose()
      ;(quantumFoamRef.current.material as THREE.Material).dispose()
      quantumFoamRef.current = null
    }

    if (!showQuantumFoam) return

    // Quantum foam: a dense field of tiny particles filling the inner volume
    // with rapid, shimmering motion — like spacetime foam at Planck scale
    const foamCount = 500 // Reduced from 1000 to 500 for performance
    const foamPositions = new Float32Array(foamCount * 3)
    const foamColors = new Float32Array(foamCount * 3)
    const foamPhases = new Float32Array(foamCount)

    // Foam color palette: strictly desaturated ambient teals/cyans only
    // (no white-hot specks — color temperature contrast for trade node action states)
    const foamPalette = [
      new THREE.Color('#22d3ee'), // cyan
      new THREE.Color('#60a5fa'), // soft blue
      new THREE.Color('#93c5fd'), // light blue
      new THREE.Color('#38bdf8'), // sky blue
      new THREE.Color('#7dd3fc'), // pale cyan
    ]

    for (let i = 0; i < foamCount; i++) {
      // Gravity Radius Tightening: clamp distribution boundary to R < 2.0
      // so the central core has breathing room from the outer position ring (R = 6)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = 1.2 + Math.random() * 1.5 // inner volume, radius 1.2–2.7

      foamPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      foamPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) - 1
      foamPositions[i * 3 + 2] = r * Math.cos(phi)

      const color = foamPalette[Math.floor(Math.random() * foamPalette.length)]
      foamColors[i * 3] = color.r
      foamColors[i * 3 + 1] = color.g
      foamColors[i * 3 + 2] = color.b

      foamPhases[i] = Math.random() * Math.PI * 2
    }

    quantumFoamPhasesRef.current = foamPhases

    const foamGeo = new THREE.BufferGeometry()
    foamGeo.setAttribute('position', new THREE.BufferAttribute(foamPositions, 3))
    foamGeo.setAttribute('color', new THREE.BufferAttribute(foamColors, 3))

    const foamMat = new THREE.PointsMaterial({
      size: 0.014, // Micro-Stardust Scaling: dropped ~65% from 0.04
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.25, // Opacity & Density Layering: reduced from 0.3
    })

    const foamPoints = new THREE.Points(foamGeo, foamMat)
    scene.add(foamPoints)
    quantumFoamRef.current = foamPoints
  }, [showQuantumFoam])

  // ── Update Gravity Well Config ────────────────────────────────────────────

  useEffect(() => {
    gravityWellConfigRef.current = gravityWell
  }, [gravityWell])

  // ── Update Nodes ──────────────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove old node meshes — capture each mesh's current visual position
    // first so rebuilt meshes resume gliding from where they were.
    nodeMeshesRef.current.forEach((mesh, id) => {
      nodeGlideFromRef.current.set(id, mesh.position.clone())
      scene.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    })
    nodeMeshesRef.current.clear()

    // Remove old pond rings
    pondRingsRef.current.forEach((ring) => {
      scene.remove(ring)
      ring.geometry.dispose()
      ;(ring.material as THREE.Material).dispose()
    })
    pondRingsRef.current = []

    // Remove old volcanic particles
    volcanicParticlesRef.current.forEach((pts) => {
      scene.remove(pts)
      pts.geometry.dispose()
      ;(pts.material as THREE.Material).dispose()
    })
    volcanicParticlesRef.current = []

    // Create node meshes
    nodes.forEach((node) => {
      const [x, y, z] = node.position
      const catConfig = theme.categories[node.category] || theme.categories['default']
      if (!catConfig) return

      // ── Node Sphere ──────────────────────────────────────────────────
      // True-Mass Scaling: use node.radius if explicitly set (derived from
      // xrp_equivalent cost basis), otherwise fall back to theme category radius.
      const radius = node.radius != null
        ? node.radius
        : typeof catConfig.radius === 'function'
          ? catConfig.radius(node.value ?? 0)
          : catConfig.radius

      // 2026-11-12 operator request: smaller solid nodes — scale down at the
      // GEOMETRY level (mesh.scale is overwritten by the pulse loop each
      // frame). The multiplier is uniform, so true-mass proportions hold.
      const renderRadius = radius * NODE_RADIUS_SCALE
      const geo = new THREE.SphereGeometry(renderRadius, 32, 32)
      // Use per-node currency color if set, otherwise fall back to theme category color
      const baseColor = new THREE.Color(node.color ?? catConfig.color)

      const mat = new THREE.ShaderMaterial({
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        uniforms: {
          uColor: { value: baseColor },
          uTime: { value: 0 },
          uPulseSpeed: { value: catConfig.pulseSpeed },
          uPulseAmp: { value: catConfig.pulseAmp },
          // Opt-in per-node glow multiplier — nodes that omit glowScale get
          // 1.0, i.e. byte-for-byte the legacy hot-core glow (the matrix
          // canvas stays untouched); 2026-11-12 circle touch-down: the radar
          // TOP/BOTTOM circles and the bot page's outer ring pass 0.85, and
          // the core balls pass 0.5 on both pages.
          uGlowScale: { value: node.glowScale ?? 1.0 },
        },
        transparent: true,
        depthWrite: true,
        blending: THREE.NormalBlending,
      })

      const mesh = new THREE.Mesh(geo, mat)
      // Resume from the last visual position (glide start) when this node
      // existed before the rebuild; otherwise snap straight to the target.
      const glideFrom = nodeGlideFromRef.current.get(node.id)
      if (glideFrom) {
        mesh.position.copy(glideFrom)
      } else {
        mesh.position.set(x, y, z)
      }
      mesh.userData = {
        nodeId: node.id,
        category: node.category,
        state: node.state ?? 'idle',
        color: node.color ?? catConfig.color,
        pulseSpeed: catConfig.pulseSpeed,
        pulseAmp: catConfig.pulseAmp,
        glideTarget: new THREE.Vector3(x, y, z),
      }
      scene.add(mesh)
      nodeMeshesRef.current.set(node.id, mesh)
      nodeGlideFromRef.current.delete(node.id) // consumed — rebuilt next cycle

      // ── Pond Rings (Stratus) ─────────────────────────────────────────
      if (showRing && catConfig.pondRings) {
        for (let i = 0; i < 3; i++) {
          const ringGeo = new THREE.TorusGeometry(
            renderRadius * (1.8 + i * 0.6),
            0.024, // tube shrinks with the node (2026-11-12 scale-down)
            16,
            64,
          )
          const ringMat = new THREE.ShaderMaterial({
            vertexShader: ringVertexShader,
            fragmentShader: ringFragmentShader,
            uniforms: {
              uColor: { value: baseColor },
              uTime: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
          const ring = new THREE.Mesh(ringGeo, ringMat)
          ring.position.copy(mesh.position)
          ring.rotation.x = Math.PI / 2 + (i * Math.PI) / 6
          scene.add(ring)
          pondRingsRef.current.push(ring)
        }
      }

      // ── Volcanic Particles ───────────────────────────────────────────
      if (catConfig.volcanicParticles) {
        const vpCount = 80
        const vpPositions = new Float32Array(vpCount * 3)
        for (let i = 0; i < vpCount; i++) {
          const theta = Math.random() * Math.PI * 2
          const phi = Math.acos(2 * Math.random() - 1)
          const r = renderRadius * (1.5 + Math.random() * 2.5) // particles orbiting outside the smaller node sphere
          vpPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
          vpPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
          vpPositions[i * 3 + 2] = r * Math.cos(phi)
        }
        const vpGeo = new THREE.BufferGeometry()
        vpGeo.setAttribute('position', new THREE.BufferAttribute(vpPositions, 3))
        const vpMat = new THREE.PointsMaterial({
          color: baseColor,
          size: 0.06,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.6,
        })
        const vpPoints = new THREE.Points(vpGeo, vpMat)
        vpPoints.position.copy(mesh.position)
        scene.add(vpPoints)
        volcanicParticlesRef.current.push(vpPoints)
      }
    })

    // Drop glide carry-over for nodes that no longer exist
    nodeGlideFromRef.current.forEach((_, id) => {
      if (!nodeMeshesRef.current.has(id)) nodeGlideFromRef.current.delete(id)
    })
  }, [nodes, theme.categories, showRing])

  // ── Update Tracers ────────────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove old tracer lines
    tracerLinesRef.current.forEach((line) => {
      scene.remove(line)
      line.geometry.dispose()
      ;(line.material as THREE.Material).dispose()
    })
    tracerLinesRef.current.clear()

    // Store tracer data for animation (always store so animation loop can read)
    tracerDataRef.current = tracers

    // Only create new tracer lines if feature is enabled
    if (!showTracers) return

    // Create new tracer lines
    tracers.forEach((tracer) => {
      const points = [
        new THREE.Vector3(...tracer.from),
        new THREE.Vector3(...tracer.to),
      ]
      const geo = new THREE.BufferGeometry().setFromPoints(points)
      const color = tracer.color ?? theme.ambientParticle
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.Line(geo, mat)
      scene.add(line)
      tracerLinesRef.current.set(tracer.id, line)
    })
  }, [tracers, theme.ambientParticle, showTracers])

  // ── Update Plankton Particles ─────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove old plankton system
    if (planktonParticlesRef.current) {
      scene.remove(planktonParticlesRef.current)
      planktonParticlesRef.current.geometry.dispose()
      ;(planktonParticlesRef.current.material as THREE.Material).dispose()
      planktonParticlesRef.current = null
    }

    const particles = planktonParticles
    if (!particles || particles.length === 0) return

    planktonDataRef.current = particles

    const count = particles.length
    const positions = new Float32Array(count * 3)
    const progress = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      const p = particles[i]
      // Start at "from" position
      positions[i * 3] = p.from[0]
      positions[i * 3 + 1] = p.from[1]
      positions[i * 3 + 2] = p.from[2]
      // Random initial progress so they're staggered
      progress[i] = Math.random()
    }

    planktonProgressRef.current = progress

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

    const mat = new THREE.PointsMaterial({
      color: '#a78bfa', // default translucent violet
      size: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.8,
    })

    const points = new THREE.Points(geo, mat)
    scene.add(points)
    planktonParticlesRef.current = points
  }, [planktonParticles])

  // ── Update Surface Ripples ────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove ripples no longer in the input list
    const activeIds = new Set(surfaceRipples.map((r) => r.id))
    surfaceRippleRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        surfaceRippleRefs.current.delete(id)
      }
    })

    // Add new ripples
    surfaceRipples.forEach((ripple) => {
      if (surfaceRippleRefs.current.has(ripple.id)) return

      const maxRadius = ripple.maxRadius ?? 2.0
      const speed = ripple.speed ?? 0.8
      const lifetime = ripple.lifetime ?? 3.0
      const color = ripple.color ?? '#60a5fa'

      const ringGeo = new THREE.TorusGeometry(0.05, 0.02, 8, 48)
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const ringMesh = new THREE.Mesh(ringGeo, ringMat)
      ringMesh.position.set(...ripple.center)
      ringMesh.rotation.x = Math.PI / 2
      scene.add(ringMesh)

      surfaceRippleRefs.current.set(ripple.id, {
        mesh: ringMesh,
        born: now,
        lifetime,
        maxRadius,
        speed,
      })
    })
  }, [surfaceRipples])

  // ── Update Shockwaves ─────────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove shockwaves no longer in the input list
    const activeIds = new Set(shockwaves.map((s) => s.id))
    shockwaveRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        shockwaveRefs.current.delete(id)
      }
    })

    // Add new shockwaves
    shockwaves.forEach((sw) => {
      if (shockwaveRefs.current.has(sw.id)) return

      const maxRadius = sw.maxRadius ?? 5.0
      const speed = sw.speed ?? 2.0
      const lifetime = sw.lifetime ?? 2.0
      const color = sw.color ?? '#f59e0b'

      const ringGeo = new THREE.TorusGeometry(0.05, 0.03, 8, 64)
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const ringMesh = new THREE.Mesh(ringGeo, ringMat)
      ringMesh.position.set(...sw.origin)
      ringMesh.rotation.x = Math.PI / 2
      scene.add(ringMesh)

      shockwaveRefs.current.set(sw.id, {
        mesh: ringMesh,
        born: now,
        lifetime,
        maxRadius,
        speed,
      })
    })
  }, [shockwaves])

  // ── Update Execution Rings ────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove execution rings no longer in the input list
    const activeIds = new Set(executionRingData?.map((r) => r.id) ?? [])
    executionRingRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        executionRingRefs.current.delete(id)
      }
    })

    // Add new execution rings
    executionRingData?.forEach((ring) => {
      if (executionRingRefs.current.has(ring.id)) return

      // Find the first node in the path to anchor the ring
      const firstNodeId = ring.pathNodeIds?.[0]
      const anchorNode = firstNodeId ? nodes.find((n) => n.id === firstNodeId) : null
      const position: [number, number, number] = anchorNode?.position ?? [0, 0, 0]

      const maxRadius = 3.0 + ring.profitXrp * 0.5
      const lifetime = 2.5
      const color = ring.profitXrp > 0 ? '#22c55e' : '#ef4444'

      const ringGeo = new THREE.TorusGeometry(0.05, 0.04, 8, 64)
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const ringMesh = new THREE.Mesh(ringGeo, ringMat)
      ringMesh.position.set(...position)
      ringMesh.rotation.x = Math.PI / 2
      scene.add(ringMesh)

      executionRingRefs.current.set(ring.id, {
        mesh: ringMesh,
        born: now,
        lifetime,
        maxRadius,
      })
    })
  }, [executionRingData, nodes])

  // ── Update Kinetic Torpedoes ──────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove torpedoes no longer in the input list
    const activeIds = new Set(kineticTorpedoes.map((t) => t.id))
    torpedoRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        torpedoRefs.current.delete(id)
      }
    })

    // Add new torpedoes
    kineticTorpedoes.forEach((torp) => {
      if (torpedoRefs.current.has(torp.id)) return

      const size = torp.size ?? 0.08
      const speed = torp.speed ?? 0.5
      const color = torp.color ?? '#f97316'

      const geo = new THREE.SphereGeometry(size, 8, 8)
      const mat = new THREE.MeshBasicMaterial({
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...torp.from)
      scene.add(mesh)

      torpedoRefs.current.set(torp.id, {
        mesh,
        from: new THREE.Vector3(...torp.from),
        to: new THREE.Vector3(...torp.to),
        speed,
      })
    })
  }, [kineticTorpedoes])

  // ── Update Swarm Particles ───────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove swarms no longer in the input list
    const activeIds = new Set(swarmParticles.map((s) => s.id))
    swarmRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.points)
        entry.points.geometry.dispose()
        ;(entry.points.material as THREE.Material).dispose()
        swarmRefs.current.delete(id)
      }
    })

    // Add new swarms
    swarmParticles.forEach((swarm) => {
      if (swarmRefs.current.has(swarm.id)) return

      const count = swarm.count ?? 30
      const radius = swarm.radius ?? 0.8 // Default swarm radius: 0.8 units
      const speed = swarm.speed ?? 0.5
      const color = swarm.color ?? '#a78bfa'

      const positions = new Float32Array(count * 3)
      const offsets = new Float32Array(count)

      for (let i = 0; i < count; i++) {
        offsets[i] = Math.random()
        const angle = Math.random() * Math.PI * 2
        const r = radius * (1.2 + Math.random() * 1.5)  // Swarm particles orbit slightly outside the core radius
        positions[i * 3] = swarm.anchor[0] + Math.cos(angle) * r
        positions[i * 3 + 1] = swarm.anchor[1] + (Math.random() - 0.5) * radius
        positions[i * 3 + 2] = swarm.anchor[2] + Math.sin(angle) * r
      }

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

      const mat = new THREE.PointsMaterial({
        color,
        size: 0.03,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.6,
      })

      const points = new THREE.Points(geo, mat)
      scene.add(points)

      swarmRefs.current.set(swarm.id, {
        points,
        anchor: new THREE.Vector3(...swarm.anchor),
        radius,
        speed,
        offsets,
      })
    })
  }, [swarmParticles])

  // ── Update Ghost Trails ──────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove trails no longer in the input list
    const activeIds = new Set(ghostTrails.map((t) => t.id))
    ghostTrailRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.line)
        entry.line.geometry.dispose()
        ;(entry.line.material as THREE.Material).dispose()
        ghostTrailRefs.current.delete(id)
      }
    })

    // Add new trails
    ghostTrails.forEach((trail) => {
      if (ghostTrailRefs.current.has(trail.id)) return

      const lifetime = trail.lifetime ?? 4.0
      const color = trail.color ?? '#818cf8'
      const width = trail.width ?? 0.02

      const points = trail.path.map((p) => new THREE.Vector3(...p))
      const geo = new THREE.BufferGeometry().setFromPoints(points)
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        linewidth: 1, // WebGL limit
      })
      const line = new THREE.Line(geo, mat)
      scene.add(line)

      ghostTrailRefs.current.set(trail.id, {
        line,
        born: now,
        lifetime,
      })
    })
  }, [ghostTrails])

  // ── Update Smoldering Embers ─────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove embers no longer in the input list
    const activeIds = new Set(smolderingEmbers.map((e) => e.id))
    smolderingEmbersRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.points)
        entry.points.geometry.dispose()
        ;(entry.points.material as THREE.Material).dispose()
        smolderingEmbersRefs.current.delete(id)
      }
    })

    // Add new embers
    smolderingEmbers.forEach((ember) => {
      if (smolderingEmbersRefs.current.has(ember.id)) return

      const count = ember.count ?? 20
      const radius = ember.radius ?? 0.5
      const lifetime = ember.lifetime ?? 3.0
      const color = ember.color ?? '#fbbf24'

      const positions = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        const r = radius * Math.random()
        positions[i * 3] = ember.anchor[0] + r * Math.sin(phi) * Math.cos(theta)
        positions[i * 3 + 1] = ember.anchor[1] + r * Math.sin(phi) * Math.sin(theta)
        positions[i * 3 + 2] = ember.anchor[2] + r * Math.cos(phi)
      }

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

      const mat = new THREE.PointsMaterial({
        color,
        size: 0.04,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.5,
      })

      const points = new THREE.Points(geo, mat)
      points.position.set(...ember.anchor)
      scene.add(points)

      smolderingEmbersRefs.current.set(ember.id, {
        points,
        born: now,
        lifetime,
      })
    })
  }, [smolderingEmbers])

  // ── Update Bloat Effects ─────────────────────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const now = clockRef.current.getElapsedTime()

    // Remove bloats no longer in the input list
    const activeIds = new Set(bloatEffects.map((b) => b.id))
    bloatRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        bloatRefs.current.delete(id)
      }
    })

    // Add new bloats
    bloatEffects.forEach((bloat) => {
      if (bloatRefs.current.has(bloat.id)) return

      const maxScale = bloat.maxScale ?? 1.8
      const lifetime = bloat.lifetime ?? 2.5
      const color = bloat.color ?? '#fbbf24'
      const baseScale = 0.3

      const geo = new THREE.SphereGeometry(1, 24, 24)
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...bloat.target)
      mesh.scale.setScalar(baseScale)
      scene.add(mesh)

      bloatRefs.current.set(bloat.id, {
        mesh,
        born: now,
        lifetime,
        maxScale,
        baseScale,
      })
    })
  }, [bloatEffects])

  // ── Update Mean Reversion Force Fields ───────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove force fields no longer in the input list
    const activeIds = new Set(meanReversionForceFields.map((f) => f.id))
    meanReversionFFRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        meanReversionFFRefs.current.delete(id)
      }
    })

    // Add new force fields
    meanReversionForceFields.forEach((ff) => {
      if (meanReversionFFRefs.current.has(ff.id)) return

      const radius = ff.radius ?? 2.0
      const intensity = ff.intensity ?? 0.5
      const color = ff.color ?? '#22c55e'

      const geo = new THREE.SphereGeometry(radius, 32, 32)
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.08 + intensity * 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: true,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...ff.center)
      scene.add(mesh)

      meanReversionFFRefs.current.set(ff.id, { mesh, intensity })
    })
  }, [meanReversionForceFields])

  // ── Update Splash Slippage Force Fields ──────────────────────────────────

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove force fields no longer in the input list
    const activeIds = new Set(splashSlippageForceFields.map((f) => f.id))
    splashSlippageFFRefs.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh)
        entry.mesh.geometry.dispose()
        ;(entry.mesh.material as THREE.Material).dispose()
        splashSlippageFFRefs.current.delete(id)
      }
    })

    // Add new force fields
    splashSlippageForceFields.forEach((ff) => {
      if (splashSlippageFFRefs.current.has(ff.id)) return

      const radius = ff.radius ?? 1.5
      const intensity = ff.intensity ?? 0.4
      const color = ff.color ?? '#f59e0b'

      const geo = new THREE.SphereGeometry(radius, 32, 32)
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.06 + intensity * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: true,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(...ff.center)
      scene.add(mesh)

      splashSlippageFFRefs.current.set(ff.id, { mesh, intensity })
    })
  }, [splashSlippageForceFields])

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-h-[400px] cursor-grab active:cursor-grabbing ${className}`}
    />
  )
}