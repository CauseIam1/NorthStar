'use client'

import { useEffect, useRef, useMemo } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import type { MatrixNode, TransactionTracer } from '@/hooks/useMatrixData'
import { getCurrencyColor } from '@/utils/currencyColor'

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

interface MatrixMeshProps {
  nodes: MatrixNode[]
  tracers: TransactionTracer[]
  onNodeClick?: (node: MatrixNode) => void
}

// ─────────────────────────────────────────────────────────────────────────────
// Color Palette — Structural / Non-Asset Colors
// Asset node colors are now deterministically generated via getCurrencyColor()
// ─────────────────────────────────────────────────────────────────────────────

const COLORS = {
  edgeDefault: new THREE.Color('#1e293b'),      // slate-800
  edgeActive: new THREE.Color('#34d399'),      // emerald-400
  tracerBuy: new THREE.Color('#34d399'),        // emerald-400
  tracerSell: new THREE.Color('#ef4444'),       // red-500
  tracerMultiHop: new THREE.Color('#fbbf24'),   // amber-400
  ambientParticle: new THREE.Color('#38bdf8'),  // sky-400
  background: new THREE.Color('#020617'),       // slate-950
}

// ─────────────────────────────────────────────────────────────────────────────
// Shader Materials
// ─────────────────────────────────────────────────────────────────────────────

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
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    float pulse = 1.0 + sin(uTime * uPulseSpeed) * uPulseAmp;
    float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
    float glow = fresnel * 0.6 + 0.4;
    vec3 color = uColor * glow * pulse;
    float alpha = 0.7 + fresnel * 0.3;
    gl_FragColor = vec4(color, alpha);
  }
`

const pondRingVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const pondRingFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    float dist = length(vUv - 0.5) * 2.0;
    float ring = smoothstep(0.85, 0.95, dist) * smoothstep(1.0, 0.9, dist);
    float pulse = 1.0 + sin(uTime * 1.5 + dist * 3.0) * 0.15;
    float alpha = ring * 0.5 * pulse;
    gl_FragColor = vec4(uColor, alpha);
  }
`

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function MatrixMesh({ nodes, tracers, onNodeClick }: MatrixMeshProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const composerRef = useRef<EffectComposer | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const nodeMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map())
  const edgeLinesRef = useRef<THREE.LineSegments | null>(null)
  const tracerMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map())
  const particleSystemRef = useRef<THREE.Points | null>(null)
  const volcanicParticlesRef = useRef<Map<string, THREE.Points>>(new Map())
  const pondRingsRef = useRef<Map<string, THREE.Mesh>>(new Map())
  const clockRef = useRef<THREE.Clock>(new THREE.Clock())
  const animFrameRef = useRef<number>(0)
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster())
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2())

  // ── Memoized node position lookup ──────────────────────────────────────
  const nodePositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>()
    nodes.forEach((n) => map.set(n.asset, n.position))
    return map
  }, [nodes])

  // ── Initialize Three.js Scene ───────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current
    const width = container.clientWidth
    const height = container.clientHeight

    // Scene
    const scene = new THREE.Scene()
    scene.background = COLORS.background
    scene.fog = new THREE.FogExp2(COLORS.background, 0.00015)
    sceneRef.current = scene

    // Camera
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 200)
    camera.position.set(8, 6, 14)
    camera.lookAt(0, 1, 0)
    cameraRef.current = camera

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // Post-processing — Bloom for bioluminescent glow
    const renderPass = new RenderPass(scene, camera)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.8,   // strength
      0.4,   // radius
      0.85   // threshold
    )
    const composer = new EffectComposer(renderer)
    composer.addPass(renderPass)
    composer.addPass(bloomPass)
    composerRef.current = composer

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 4
    controls.maxDistance = 30
    controls.maxPolarAngle = Math.PI * 0.7
    controls.target.set(0, 1, 0)
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.15
    controlsRef.current = controls

    // ── Ambient Particles ────────────────────────────────────────────────
    const particleCount = 600
    const particleGeo = new THREE.BufferGeometry()
    const particlePositions = new Float32Array(particleCount * 3)
    const particleSizes = new Float32Array(particleCount)

    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 30
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 20
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 30
      particleSizes[i] = Math.random() * 3 + 1
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3))
    particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1))

    const particleMat = new THREE.PointsMaterial({
      color: COLORS.ambientParticle,
      size: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.4,
    })

    const particles = new THREE.Points(particleGeo, particleMat)
    scene.add(particles)
    particleSystemRef.current = particles

    // ── Grid Floor ───────────────────────────────────────────────────────
    const gridHelper = new THREE.PolarGridHelper(12, 48, 32, 128, 0x1e293b, 0x1e293b)
    gridHelper.position.y = -4
    scene.add(gridHelper)

    // ── Ambient Light ────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0x1e293b, 0.5))

    // ── Point Light at XRP Core ──────────────────────────────────────────
    const coreLight = new THREE.PointLight(0x38bdf8, 2, 15, 1.5)
    coreLight.position.set(0, -2, 0)
    scene.add(coreLight)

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
        for (const [asset, mesh] of nodeMeshesRef.current) {
          if (mesh === clickedMesh) {
            const node = nodes.find((n) => n.asset === asset)
            if (node) onNodeClick(node)
            break
          }
        }
      }
    }
    container.addEventListener('click', handleClick)

    // ── Animation Loop ────────────────────────────────────────────────────
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate)

      const time = clockRef.current.getElapsedTime()

      controlsRef.current?.update()

      // Animate ambient particles
      if (particleSystemRef.current) {
        particleSystemRef.current.rotation.y += 0.0003
        particleSystemRef.current.rotation.x += 0.0001
      }

      // Animate node pulsing
      nodeMeshesRef.current.forEach((mesh, asset) => {
        const node = nodes.find((n) => n.asset === asset)
        if (!node) return
        const pulseSpeed = node.category === 'volcanic' ? 2.5 : node.category === 'stratus' ? 1.5 : 1.0
        const pulseAmp = node.category === 'volcanic' ? 0.15 : node.category === 'stratus' ? 0.08 : 0.05
        const scale = 1 + Math.sin(time * pulseSpeed) * pulseAmp
        mesh.scale.setScalar(scale)

        // Update shader uniforms
        const mat = mesh.material as THREE.ShaderMaterial
        if (mat.uniforms) {
          mat.uniforms.uTime.value = time
        }
      })

      // Animate pond rings
      pondRingsRef.current.forEach((ring) => {
        const mat = ring.material as THREE.ShaderMaterial
        if (mat.uniforms) {
          mat.uniforms.uTime.value = time
        }
        ring.rotation.z += 0.002
      })

      composerRef.current?.render()
    }
    animate()

    // ── Cleanup ──────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(animFrameRef.current)
      window.removeEventListener('resize', handleResize)
      container.removeEventListener('click', handleClick)
      renderer.dispose()
      composer.dispose()
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement)
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Update Nodes ──────────────────────────────────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove old node meshes
    nodeMeshesRef.current.forEach((mesh) => {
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
    pondRingsRef.current.clear()

    // Remove old volcanic particles
    volcanicParticlesRef.current.forEach((pts) => {
      scene.remove(pts)
      pts.geometry.dispose()
      ;(pts.material as THREE.Material).dispose()
    })
    volcanicParticlesRef.current.clear()

    // Create node meshes
    nodes.forEach((node) => {
      const [x, y, z] = node.position

      // ── Node Sphere ──────────────────────────────────────────────────
      const radius = node.category === 'xrp_core'
        ? 0.6
        : node.category === 'volcanic'
        ? 0.25 + (node.xrpEquivalent || 0) * 0.0002
        : node.category === 'stratus'
        ? 0.2
        : 0.15

      const geo = new THREE.SphereGeometry(radius, 32, 32)

      // Deterministic color from asset code — permanent visual identity
      const hexColor = getCurrencyColor(node.asset)
      const baseColor = new THREE.Color(hexColor)

      // Pulse dynamics still driven by category for behavioral distinction
      let pulseSpeed: number
      let pulseAmp: number

      switch (node.category) {
        case 'xrp_core':
          pulseSpeed = 1.0
          pulseAmp = 0.08
          break
        case 'volcanic':
          pulseSpeed = 2.5
          pulseAmp = 0.15
          break
        case 'stratus':
          pulseSpeed = 1.5
          pulseAmp = 0.08
          break
        case 'isolated':
          pulseSpeed = 0.8
          pulseAmp = 0.05
          break
      }

      const mat = new THREE.ShaderMaterial({
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        uniforms: {
          uColor: { value: baseColor },
          uTime: { value: 0 },
          uPulseSpeed: { value: pulseSpeed },
          uPulseAmp: { value: pulseAmp },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })

      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(x, y, z)
      mesh.userData = { asset: node.asset, category: node.category }
      scene.add(mesh)
      nodeMeshesRef.current.set(node.asset, mesh)

      // ── Outer Glow Halo ───────────────────────────────────────────────
      const haloGeo = new THREE.SphereGeometry(radius * 1.6, 32, 32)
      // Glow halo uses a brightened variant of the asset's deterministic color
      const haloColor = baseColor.clone().multiplyScalar(1.5)

      const haloMat = new THREE.ShaderMaterial({
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        uniforms: {
          uColor: { value: haloColor },
          uTime: { value: 0 },
          uPulseSpeed: { value: pulseSpeed * 0.7 },
          uPulseAmp: { value: pulseAmp * 0.5 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.3,
      })

      const halo = new THREE.Mesh(haloGeo, haloMat)
      halo.position.copy(mesh.position)
      halo.userData = { isHalo: true, parentAsset: node.asset }
      scene.add(halo)
      // Store with a halo key
      nodeMeshesRef.current.set(`halo_${node.asset}`, halo)

      // ── Pond Rings for Stratus ────────────────────────────────────────
      if (node.category === 'stratus') {
        const ringGeo = new THREE.PlaneGeometry(radius * 5, radius * 5)
        const ringMat = new THREE.ShaderMaterial({
          vertexShader: pondRingVertexShader,
          fragmentShader: pondRingFragmentShader,
          uniforms: {
            uColor: { value: baseColor },
            uTime: { value: 0 },
          },
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
        const ring = new THREE.Mesh(ringGeo, ringMat)
        ring.position.copy(mesh.position)
        ring.rotation.x = -Math.PI / 2
        scene.add(ring)
        pondRingsRef.current.set(node.asset, ring)
      }

      // ── Volcanic Particle Emissions ───────────────────────────────────
      if (node.category === 'volcanic') {
        const emitCount = 40
        const emitGeo = new THREE.BufferGeometry()
        const emitPositions = new Float32Array(emitCount * 3)
        const emitSizes = new Float32Array(emitCount)

        for (let i = 0; i < emitCount; i++) {
          emitPositions[i * 3] = (Math.random() - 0.5) * 1.5
          emitPositions[i * 3 + 1] = Math.random() * 2
          emitPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.5
          emitSizes[i] = Math.random() * 2 + 0.5
        }

        emitGeo.setAttribute('position', new THREE.BufferAttribute(emitPositions, 3))
        emitGeo.setAttribute('size', new THREE.BufferAttribute(emitSizes, 1))

        const emitMat = new THREE.PointsMaterial({
          color: baseColor,
          size: 0.06,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.6,
        })

        const emitParticles = new THREE.Points(emitGeo, emitMat)
        emitParticles.position.copy(mesh.position)
        scene.add(emitParticles)
        volcanicParticlesRef.current.set(node.asset, emitParticles)
      }
    })

    // ── Update Edges ────────────────────────────────────────────────────────
    if (edgeLinesRef.current) {
      scene.remove(edgeLinesRef.current)
      edgeLinesRef.current.geometry.dispose()
      ;(edgeLinesRef.current.material as THREE.Material).dispose()
    }

    // Build edges between nodes that have pool relationships
    const edgeVertices: number[] = []
    const volcanicNodes = nodes.filter((n) => n.category === 'volcanic')
    const stratusNodes = nodes.filter((n) => n.category === 'stratus')
    const xrpNode = nodes.find((n) => n.category === 'xrp_core')

    // XRP Core → Volcanic (XRP-paired pools)
    if (xrpNode) {
      volcanicNodes.forEach((vn) => {
        edgeVertices.push(...xrpNode.position, ...vn.position)
      })
    }

    // Volcanic → Stratus (cross-pool connections)
    volcanicNodes.forEach((vn) => {
      // Connect each volcanic to 1-2 nearest stratus nodes
      const sorted = [...stratusNodes].sort((a, b) => {
        const distA = Math.sqrt(
          (vn.position[0] - a.position[0]) ** 2 +
          (vn.position[1] - a.position[1]) ** 2 +
          (vn.position[2] - a.position[2]) ** 2
        )
        const distB = Math.sqrt(
          (vn.position[0] - b.position[0]) ** 2 +
          (vn.position[1] - b.position[1]) ** 2 +
          (vn.position[2] - b.position[2]) ** 2
        )
        return distA - distB
      })
      sorted.slice(0, 2).forEach((sn) => {
        edgeVertices.push(...vn.position, ...sn.position)
      })
    })

    if (edgeVertices.length > 0) {
      const edgeGeo = new THREE.BufferGeometry()
      edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVertices, 3))
      const edgeMat = new THREE.LineBasicMaterial({
        color: COLORS.edgeDefault,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const lines = new THREE.LineSegments(edgeGeo, edgeMat)
      scene.add(lines)
      edgeLinesRef.current = lines
    }
  }, [nodes])

  // ── Update Tracers ─────────────────────────────────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove old tracer meshes
    tracerMeshesRef.current.forEach((mesh) => {
      scene.remove(mesh)
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    })
    tracerMeshesRef.current.clear()

    // Create tracer particles
    tracers.forEach((tracer) => {
      const fromPos = nodePositions.get(tracer.fromAsset)
      const toPos = nodePositions.get(tracer.toAsset)

      if (!fromPos || !toPos) return

      // Interpolate position along the path
      const progress = tracer.progress
      const x = fromPos[0] + (toPos[0] - fromPos[0]) * progress
      const y = fromPos[1] + (toPos[1] - fromPos[1]) * progress + Math.sin(progress * Math.PI) * 0.5
      const z = fromPos[2] + (toPos[2] - fromPos[2]) * progress

      const tracerGeo = new THREE.SphereGeometry(0.06, 8, 8)
      const tracerColor =
        tracer.color === 'emerald' ? COLORS.tracerBuy
        : tracer.color === 'red' ? COLORS.tracerSell
        : COLORS.tracerMultiHop

      const tracerMat = new THREE.MeshBasicMaterial({
        color: tracerColor,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      })

      const tracerMesh = new THREE.Mesh(tracerGeo, tracerMat)
      tracerMesh.position.set(x, y, z)
      scene.add(tracerMesh)
      tracerMeshesRef.current.set(tracer.id, tracerMesh)

      // ── Tracer Trail ──────────────────────────────────────────────────
      const trailLength = 5
      const trailGeo = new THREE.BufferGeometry()
      const trailPositions: number[] = []

      for (let i = 0; i < trailLength; i++) {
        const t = Math.max(0, progress - i * 0.03)
        const tx = fromPos[0] + (toPos[0] - fromPos[0]) * t
        const ty = fromPos[1] + (toPos[1] - fromPos[1]) * t + Math.sin(t * Math.PI) * 0.5
        const tz = fromPos[2] + (toPos[2] - fromPos[2]) * t
        trailPositions.push(tx, ty, tz)
      }

      trailGeo.setAttribute('position', new THREE.Float32BufferAttribute(trailPositions, 3))
      const trailMat = new THREE.LineBasicMaterial({
        color: tracerColor,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.4,
      })
      const trail = new THREE.Line(trailGeo, trailMat)
      scene.add(trail)
      tracerMeshesRef.current.set(`trail_${tracer.id}`, trail as unknown as THREE.Mesh)
    })
  }, [tracers, nodePositions])

  // ── Animate Volcanic Particles ────────────────────────────────────────────
  useEffect(() => {
    let animId: number
    const animateVolcanic = () => {
      animId = requestAnimationFrame(animateVolcanic)
      volcanicParticlesRef.current.forEach((pts, asset) => {
        const posArray = pts.geometry.attributes.position.array as Float32Array
        for (let i = 0; i < posArray.length; i += 3) {
          posArray[i + 1] += 0.008 // Rise
          posArray[i] += (Math.random() - 0.5) * 0.004 // Drift
          posArray[i + 2] += (Math.random() - 0.5) * 0.004
          // Reset particles that go too high
          if (posArray[i + 1] > 2.5) {
            posArray[i] = (Math.random() - 0.5) * 1.5
            posArray[i + 1] = 0
            posArray[i + 2] = (Math.random() - 0.5) * 1.5
          }
        }
        pts.geometry.attributes.position.needsUpdate = true
      })
    }
    animateVolcanic()
    return () => cancelAnimationFrame(animId)
  }, [nodes])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      style={{ background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 70%)' }}
    />
  )
}