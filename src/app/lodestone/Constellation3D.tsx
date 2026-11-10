"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, Text } from "@react-three/drei";
import {
  GraphPayload,
  NodeRow,
  EdgeRow,
  EDGE_COLOR,
  EDGE_DASHED,
  EDGE_WIDTH,
  ROLE_DOT,
  ROLE_LABEL,
  shortAddr,
  shortHash,
  tokenAccent,
} from "./lodestone-types";

/* 3-D-local vocabulary helpers (deliberately not in lodestone-types):
   EDGE_RANK orders ledger-thread draws — structural ranks under inferential;
   GENESIS_FUNDING gates the always-on amber breathing of internal/ghost
   crown vertices (2-D parity: genesis-linked house wallets pulse). */
const EDGE_RANK: Record<string, number> = {
  GENESIS_FUNDING: 0,
  AMM_CREATE: 1,
  ISSUANCE: 2,
  TRUST: 3,
  VENUE_LINK: 3,
  POOL_MESH: 4,
};
const GENESIS_FUNDING = true;

/* ── Constellation 3-D — WebGL twin of the Zone-2 Matrix (Constellation.tsx).
   Same engine-truth vocabulary, lifted off the SVG plane:
   - one galaxy per cluster_id (deterministic ring, sorted keys);
   - single-bleed mode keeps the full skeleton; grid mode packs every cluster
     as a gR-disc galaxy on a ring — ghost crown / issuer row / AMM column /
     venue column / holder arc, all at 2-D skeleton offsets compressed by one
     uniform u = gR/RX scale;
   - reuse-first registry: the first (role|wallet) row owns its crown; shared
     ghosts keep ONE placement and cross-galaxy ghost bridges thread edges
     through it (2-D "cross-cell lines", now real 3-D bridges);
   - edges: solid = on-ledger, dashed = inferential, GENESIS_FUNDING pulses
     amber, EDGE_RANK draw order, focus/ego lit rules identical to 2-D;
   - hover → provenance tips (nodeTipRows / edgeTipRows); issuer/holder/core
     click → onPickToken; ghost/AMM/venue click → ego-net pin (neighbours
     stay lit, everything else dims); focusCurrency → whole-cluster glow.
   Stack parity with RadarCanvas3D / XrplGravityWell: three + fiber 8.18 +
   drei 9.122 (pinned), same GeistMono ttf asset for drei Text. No deps. */

/* House drei-Text font — TTF, NOT woff2: the troika worker that parses font
   data for drei <Text> accepts .ttf/.otf/.woff only and throws "woff2 fonts
   not supported" on the old asset (which served 200 OK — the fetch was fine,
   the parse wasn't). That rejection left every in-canvas <Text> unresolved
   and the Constellation-3D scene stuck behind its black clear color. */
const FONT = "/fonts/GeistMono-Regular.ttf";

/* 2-D skeleton constants, mirrored verbatim from Constellation.tsx. */
const W = 1200;
const H = 780;
const CX = 600;
const CY = 420;
const RX = 330;
const RY = 215;
const HOLDER_CAP = 40;
const VENUE_CAP = 10;
const CELL_HOLDER_CAP = 14;

/* Galaxy radii in world units: roomy single-bleed disc vs compact ring cell. */
const SINGLE_R = 34;
const MULTI_R = 15;

type TipRows = [string, string][];
interface TipState {
  id: string;
  x: number;
  y: number;
  rows: TipRows;
}

function edgeStyle(edgeType: string) {
  return {
    color: EDGE_COLOR[edgeType] ?? "#71717a",
    width: EDGE_WIDTH[edgeType] ?? 1.4,
    dashed: EDGE_DASHED[edgeType] === true,
  };
}

function hashJitter(seedStr: string): number {
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) % 997;
  return (h % 24) - 12;
}

function roleLabel(n: NodeRow): string {
  if (n.role === "GHOST" || n.role === "VENUE") return shortAddr(n.wallet_address);
  return ROLE_LABEL[n.role] ?? n.role;
}

function nodeTipRows(n: NodeRow, shared: number): TipRows {
  const rows: TipRows = [["ROLE", ROLE_LABEL[n.role] ?? n.role]];
  rows.push(["WALLET", shortAddr(n.wallet_address)]);
  if (n.currency) rows.push(["TOKEN", n.currency]);
  if (n.payload && typeof n.payload.venue_label === "string") {
    rows.push(["VENUE", n.payload.venue_label]);
  }
  if (n.payload && typeof n.payload.evidence_score === "number") {
    rows.push(["EVIDENCE", Math.round(n.payload.evidence_score * 100) + "%"]);
  }
  if (n.issuer) rows.push(["ISSUER", shortAddr(n.issuer)]);
  if (n.ledger_index !== null) rows.push(["LEDGER", String(n.ledger_index)]);
  if (n.internal) rows.push(["INTERNAL", "HOUSE WALLET"]);
  if (shared > 1) rows.push(["SHARED GHOST", shared + " CLUSTERS"]);
  return rows;
}

function edgeTipRows(e: EdgeRow): TipRows {
  const rows: TipRows = [["EDGE", e.edge_type.replace(/_/g, " ")]];
  rows.push(["CONF", Math.round(e.edge_confidence * 100) + "%"]);
  if (e.ledger_index !== null) rows.push(["LEDGER", String(e.ledger_index)]);
  if (e.tx_hash) rows.push(["TX", shortHash(e.tx_hash)]);
  const p = e.payload;
  if (p && typeof p.venue_label === "string") rows.push(["VENUE", p.venue_label]);
  if (p && typeof p.census === "object" && p.census !== null)
    rows.push(["CENSUS", JSON.stringify(p.census)]);
  if (p && typeof p.census === "string") rows.push(["CENSUS", p.census]);
  if (p && typeof p.drops === "string") rows.push(["DROPS", p.drops]);
  if (p && p.delivered && typeof p.delivered === "object") {
    const d = p.delivered as Record<string, unknown>;
    if (typeof d.drops === "string") rows.push(["DELIVERED", d.drops + " drops"]);
  }
  return rows;
}

/* 3-D elevation: wallet altitude follows role semantics (ghost crest highest,
   holder ring at sea level) plus a dome lift that rises toward galaxy core —
   the eye reads the issuer's gravity the way the 2-D radial gradient did. */
const ROLE_ALT: Record<string, number> = {
  GHOST: 0.62,
  ISSUER: 0.55,
  AMM_CREATOR: 0.3,
  AMM_POOL: 0.3,
  VENUE: 0.26,
  HOLDER: 0,
};

/* Node radii as fractions of galaxy radius (2-D px radii ÷ 190 skeleton px). */
const ROLE_R: Record<string, number> = {
  ISSUER: 0.047,
  GHOST: 0.042,
  AMM_CREATOR: 0.032,
  AMM_POOL: 0.032,
  VENUE: 0.037,
  HOLDER: 0.018,
};

interface WorldPos {
  x: number;
  y: number;
  z: number;
}
interface LayoutNode3 {
  node: NodeRow;
  pos: WorldPos;
  shared: number;
}
interface LayoutEdge3 {
  edge: EdgeRow;
  a: WorldPos;
  b: WorldPos;
  fromW: string;
  toW: string;
}
interface Galaxy3 {
  id: string;
  center: WorldPos;
  currencies: string;
  shared: number;
  coreY: number;
}
interface Layout3 {
  multi: boolean;
  galaxies: Galaxy3[];
  nodes: LayoutNode3[];
  edges: LayoutEdge3[];
  aggregate: number;
  gR: number;
  u: number;
  lift: number;
  camDist: number;
  targetY: number;
  fogNear: number;
  fogFar: number;
}

/* Shared ghost ring geometry: 2-D r = 16 + min(shared,4)*2.5 px on a 8-px
   body → ring radius ≈ 2r + steps of 0.22 galaxy radii. */
const sharedRingR = (r: number, shared: number) => r * (2 + Math.min(shared, 4) * 0.22);

/* Layout engine — the 2-D placement skeleton in world units. */

function buildLayout3(graph: GraphPayload): Layout3 | null {
  if (graph.nodes.length === 0) return null;

  const sharedCounts = new Map<string, number>();
  graph.ghost_clusters.forEach((g) => sharedCounts.set(g.wallet, g.cluster_ids.length));
  const sharedOf = (n: NodeRow) => sharedCounts.get(n.wallet_address) ?? 1;

  const clusterIds = Array.from(new Set(graph.nodes.map((n) => n.cluster_id))).sort();
  const multi = clusterIds.length > 1;

  const gR = multi ? MULTI_R : SINGLE_R;
  const u = gR / RX; /* one uniform skeleton-px → world-unit scale */
  const lift = gR * 0.62;

  const centers = new Map<string, [number, number]>();
  let ringR = 0;
  if (multi) {
    /* Radius grows with count so inter-galaxy spacing stays ≥ 2.55·gR no
       matter how many clusters the census returns. */
    ringR = Math.max(gR * 2.1, (clusterIds.length * gR * 2.55) / (2 * Math.PI));
    clusterIds.forEach((cid, i) => {
      const a = (i / clusterIds.length) * Math.PI * 2 - Math.PI / 2;
      centers.set(cid, [Math.cos(a) * ringR, Math.sin(a) * ringR]);
    });
  } else {
    centers.set(clusterIds[0], [0, 0]);
  }

  const galaxies: Galaxy3[] = [];
  const nodes: LayoutNode3[] = [];
  const edges: LayoutEdge3[] = [];
  const placements = new Map<string, WorldPos>();
  const registered = new Set<string>();
  let aggregate = 0;

  /* Reuse-first vertex registry — 2-D parity: the first (role|wallet) row
     owns its crown; shared ghosts appear exactly once and every other
     cluster's edges thread to it across the ring (ghost bridges). */
  const place = (n: NodeRow, px: number, py: number, gx: number, gz: number, shared: number) => {
    const k = n.role + "|" + n.wallet_address;
    if (registered.has(k)) return;
    registered.add(k);
    const wx = (px - CX) * u;
    const wz = (CY - py) * u; /* SVG y-down → world −z (south = +z) */
    const radial = Math.min(1, Math.hypot(wx, wz) / gR);
    const dome = lift * 0.3 * (1 - radial) * (1 - radial);
    const pos: WorldPos = {
      x: gx + wx,
      y: dome + (ROLE_ALT[n.role] ?? 0.3) * lift,
      z: gz + wz,
    };
    placements.set(n.wallet_address, pos);
    nodes.push({ node: n, pos, shared });
  };

  const byCluster = new Map<string, NodeRow[]>();
  graph.nodes.forEach((n) => {
    const arr = byCluster.get(n.cluster_id);
    if (arr) arr.push(n);
    else byCluster.set(n.cluster_id, [n]);
  });

  clusterIds.forEach((cid) => {
    const center = centers.get(cid) ?? [0, 0];
    const gx = center[0];
    const gz = center[1];
    const rows = byCluster.get(cid) ?? [];
    const issuers = rows.filter((n) => n.role === "ISSUER");
    const ghosts = rows.filter((n) => n.role === "GHOST");
    const amm = rows.filter((n) => n.role === "AMM_CREATOR" || n.role === "AMM_POOL");
    const venues = rows.filter((n) => n.role === "VENUE");
    const holders = rows
      .filter((n) => n.role === "HOLDER")
      .slice()
      .sort(
        (a, b) =>
          (a.ledger_index ?? Number.MAX_SAFE_INTEGER) -
          (b.ledger_index ?? Number.MAX_SAFE_INTEGER)
      );
    const cap = multi
      ? Math.min(holders.length, CELL_HOLDER_CAP)
      : Math.min(holders.length, HOLDER_CAP);

    const currencies = Array.from(
      new Set(
        rows
          .filter((n) => n.role === "ISSUER" || n.role === "HOLDER")
          .map((n) => n.currency)
          .filter((c) => !!c) as string[]
      )
    )
      .slice(0, 4)
      .join(" · ");
    galaxies.push({
      id: cid,
      center: { x: gx, y: 0, z: gz },
      currencies,
      shared: ghosts.filter((g) => sharedOf(g) > 1).length,
      coreY: lift * 1.3,
    });

    ghosts.forEach((g) => place(g, CX, CY - 220, gx, gz, sharedOf(g)));
    issuers.forEach((iss, i) =>
      place(iss, CX + (i - (issuers.length - 1) / 2) * 200, CY - 45, gx, gz, 0)
    );
    amm.forEach((m, i) => place(m, CX + 258, CY - 140 + i * 58, gx, gz, 0));
    venues
      .slice()
      .sort(
        (a, b) =>
          (typeof b.payload?.evidence_score === "number" ? (b.payload.evidence_score as number) : 0) -
          (typeof a.payload?.evidence_score === "number" ? (a.payload.evidence_score as number) : 0)
      )
      .slice(0, VENUE_CAP)
      .forEach((v, i) => place(v, CX - 258, CY - 150 + i * 58, gx, gz, 0));
    for (let i = 0; i < cap; i++) {
      const hh = holders[i];
      const t = cap > 1 ? i / (cap - 1) : 0.5;
      const angle = ((195 + t * 150) * Math.PI) / 180;
      place(
        hh,
        CX + RX * Math.cos(angle),
        CY + 30 - RY * Math.sin(angle) + hashJitter(hh.wallet_address) * u,
        gx,
        gz,
        0
      );
    }
    aggregate += holders.length - cap;
  });

  graph.edges.forEach((e) => {
    const a = placements.get(e.from_address) ?? (e.issuer ? placements.get(e.issuer) : undefined);
    const b = placements.get(e.to_address);
    if (!a || !b) return;
    edges.push({ edge: e, a, b, fromW: e.from_address, toW: e.to_address });
  });
  edges.sort((x, y) => (EDGE_RANK[x.edge.edge_type] ?? 2) - (EDGE_RANK[y.edge.edge_type] ?? 2));

  const extent = multi ? ringR + gR * 1.4 : gR * 1.4;
  const camDist = multi ? extent * 1.8 : gR * 3.4;
  return {
    multi,
    galaxies,
    nodes,
    edges,
    aggregate,
    gR,
    u,
    lift,
    camDist,
    targetY: multi ? lift * 0.45 : lift * 0.6,
    fogNear: camDist * 0.9,
    fogFar: camDist * 3.2,
  };
}

/* Non-interacting decoration meshes must not eat pointer events. */
const NO_RAY = () => null;

function setCursor(pointing: boolean) {
  document.body.style.cursor = pointing ? "pointer" : "";
}

/* Ring/circle drawn as a Line2-free lineLoop — cheap and fog-friendly. */
function RingLine({
  radius,
  color,
  opacity,
}: {
  radius: number;
  color: string;
  opacity: number;
}) {
  const pts = useMemo(() => {
    const arr: number[] = [];
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      arr.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    return geo;
  }, [radius]);
  useEffect(() => () => pts.dispose(), [pts]);
  return (
    <lineLoop geometry={pts} raycast={NO_RAY}>
      <lineBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </lineLoop>
  );
}

/* One galaxy = frame ring + sea-level disc + core marker, mirroring the 2-D
   dashed cell frame, radial-gradient backdrop and title block. */
function GalaxyView({
  g,
  layout,
  lit,
  onPickToken,
}: {
  g: Galaxy3;
  layout: Layout3;
  lit: boolean;
  onPickToken: (currency: string) => void;
}) {
  const coreRef = useRef<THREE.Group>(null);
  /* Stationary model: no idle spin. All motion is radar-parity breathing —
     halo opacity + core scale ride one sine; camera is user-controlled only. */
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const pulse = Math.max(0, Math.sin(clock.elapsedTime * 1.6 - 0.6));
    if (coreRef.current && lit) coreRef.current.scale.setScalar(1 + 0.06 * pulse);
    if (haloMatRef.current) {
      haloMatRef.current.opacity = lit ? 0.13 + 0.14 * pulse : 0.04;
    }
  });
  const coreR = layout.gR * 0.16;
  const firstCur = g.currencies.split(" · ")[0] || "";
  const coreColor = firstCur ? tokenAccent(firstCur) : "#94a3b8";
  const coreFs = coreR * 0.55;
  const clickable = !!firstCur;
  return (
    <group position={[g.center.x, 0, g.center.z]}>
      {/* frame ring — 2-D dashed cell frame */}
      <RingLine radius={layout.gR * 1.12} color="#3f3f46" opacity={lit ? 0.6 : 0.2} />
      {/* sea-level disc — 2-D radial-gradient backdrop */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} raycast={NO_RAY}>
        <ringGeometry args={[layout.gR * 0.96, layout.gR * 1.12, 64]} />
        <meshBasicMaterial
          color="#3f3f46"
          transparent
          opacity={lit ? 0.42 : 0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* core marker — clickable token focus (2-D issuer-region pick) */}
      <group
        position={[0, g.coreY, 0]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (clickable) onPickToken(firstCur);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (clickable) setCursor(true);
        }}
        onPointerOut={() => setCursor(false)}
      >
        <group ref={coreRef}>
          <mesh>
            <octahedronGeometry args={[coreR, 0]} />
            <meshBasicMaterial color={coreColor} transparent opacity={lit ? 1 : 0.3} />
          </mesh>
          <mesh raycast={NO_RAY}>
            <octahedronGeometry args={[coreR * 1.55, 0]} />
            <meshBasicMaterial
              color={coreColor}
              wireframe
              transparent
              opacity={lit ? 0.5 : 0.12}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
        {/* additive glow halo — XrplGravityWell glow-shell parity, pulsing */}
        <mesh raycast={NO_RAY}>
          <sphereGeometry args={[coreR * 2.8, 12, 8]} />
          <meshBasicMaterial
            ref={haloMatRef}
            color={coreColor}
            transparent
            opacity={lit ? 0.13 : 0.04}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        {g.currencies ? (
          <Text
            font={FONT}
            fontSize={coreFs}
            color={coreColor}
            anchorX="center"
            anchorY="middle"
            position={[0, -coreR * 2.4, 0]}
            fillOpacity={lit ? 0.95 : 0.25}
            outlineWidth={coreFs * 0.02}
            outlineColor="#000000"
          >
            {g.currencies.toUpperCase()}
          </Text>
        ) : null}
        {g.shared > 0 ? (
          <Text
            font={FONT}
            fontSize={coreFs * 0.8}
            color="#8b5cf6"
            anchorX="center"
            anchorY="middle"
            position={[0, -coreR * 4.1, 0]}
            fillOpacity={lit ? 0.9 : 0.25}
            outlineWidth={coreFs * 0.02}
            outlineColor="#000000"
          >
            {`SHARED GHOST ×${g.shared}`}
          </Text>
        ) : null}
      </group>
    </group>
  );
}

/* Shared-ghost wire halo — the 2-D dashed purple ring around reuse-first
   crown vertices. Pulses with GENESIS_FUNDING amber on house wallets. */
function GhostRing({
  radius,
  active,
}: {
  radius: number;
  active: boolean;
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (!matRef.current) return;
    const t = clock.elapsedTime;
    const gen = Math.max(0, Math.sin(t * 2.2 - 1.0));
    matRef.current.opacity = GENESIS_FUNDING
      ? 0.18 + 0.48 * gen
      : active
      ? 0.42
      : 0.14;
  });
  return (
    <mesh raycast={NO_RAY}>
      <torusGeometry args={[radius, radius * 0.055, 6, 48]} />
      <meshBasicMaterial
        ref={matRef}
        color="#8b5cf6"
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

/* Clickable vertex sphere: issuer/holder/core → onPickToken, ghost/AMM/venue
   → ego-net pin — the same click routing as the 2-D constellation. Internal
   house wallets carry the GENESIS_FUNDING amber pulse. */
function NodeMesh({
  entry,
  layout,
  lit,
  tips,
  onPickToken,
  onEgo,
}: {
  entry: LayoutNode3;
  layout: Layout3;
  lit: boolean;
  tips: (t: TipState | null) => void;
  onPickToken: (currency: string) => void;
  onEgo: (wallet: string) => void;
}) {
  const { node, pos, shared } = entry;
  const bodyR = Math.max((ROLE_R[node.role] ?? 0.02) * layout.gR, 0.22);
  const ringR = shared > 1 ? sharedRingR(bodyR, shared) : 0;
  const base = tokenAccent(node.currency || node.role);
  const hoveredRef = useRef(false);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const pulse = Math.max(0, Math.sin(clock.elapsedTime * 2.2 - 1.0));
    mats.current.forEach((m) => {
      if (!m) return;
      const meshBase = hoveredRef.current ? 1 : lit ? 0.8 + 0.15 * pulse : 0.3;
      if (m.userData.isCore) {
        m.opacity = GENESIS_FUNDING ? 0.35 + 0.6 * pulse : meshBase;
      } else {
        /* radar parity: lit satellites breathe, dim nodes hold a steady burn */
        m.opacity = meshBase;
      }
    });
  });
  const dimmed = !lit;
  const tip: TipState = {
    id: node.wallet_address,
    x: pos.x,
    y: pos.y,
    rows: nodeTipRows(node, shared),
  };
  const hasCur = !!node.currency;
  const pickable = hasCur && (node.role === "ISSUER" || node.role === "HOLDER");
  const labelTier = layout.camDist / Math.max(layout.gR * 1.2, 24);
  const showLabel = labelTier >= 1.4 && node.role !== "HOLDER";
  const fs = bodyR * 0.42;
  return (
    <group position={[pos.x, pos.y, pos.z]}>
      <mesh
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (pickable) onPickToken(node.currency as string);
          else onEgo(node.wallet_address);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          hoveredRef.current = true;
          setCursor(true);
          tips(tip);
        }}
        onPointerOut={() => {
          hoveredRef.current = false;
          setCursor(false);
          tips(null);
        }}
      >
        <sphereGeometry args={[bodyR, 14, 10]} />
        <meshBasicMaterial
          ref={(m) => {
            if (m) m.userData.isCore = node.internal || node.role === "GHOST";
            mats.current[0] = m;
          }}
          color={base}
          transparent
          opacity={dimmed ? 0.3 : 0.8}
          depthWrite={false}
        />
      </mesh>
      {ringR > 0 ? <GhostRing radius={ringR} active={lit} /> : null}
      {showLabel ? (
        <Text
          font={FONT}
          fontSize={fs}
          color={base}
          anchorX="left"
          anchorY="middle"
          position={[bodyR * 1.5, bodyR * 0.9, 0]}
          raycast={NO_RAY}
          fillOpacity={dimmed ? 0.35 : 0.95}
          outlineWidth={fs * 0.03}
          outlineColor="#000000"
        >
          {roleLabel(node)}
        </Text>
      ) : null}
    </group>
  );
}

/* Ledger-thread: solid for structural rank-0 links, dashed for weaker
   evidence — 3-D port of the 2-D edgeStyle (color/dash/width). Opacity
   carries the 2-D linewidth since WebGL ignores line width. */
function EdgeView({
  entry,
  lit,
  tips,
}: {
  entry: LayoutEdge3;
  lit: boolean;
  tips: (t: TipState | null) => void;
}) {
  const { edge, a, b, fromW, toW } = entry;
  const { color, width, dashed } = edgeStyle(edge.edge_type);
  const dim = lit ? 0.7 : 0.12;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(a.x, a.y, a.z),
      new THREE.Vector3(b.x, b.y, b.z),
    ]);
    if (dashed) {
      /* LineSegments.computeLineDistances() equivalent for this single
         segment: LineDashedMaterial samples the lineDistance attribute. */
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      g.setAttribute("lineDistance", new THREE.Float32BufferAttribute([0, len], 1));
    }
    return g;
  }, [a.x, a.y, a.z, b.x, b.y, b.z, dashed]);
  useEffect(() => () => geo.dispose(), [geo]);
  const op = Math.min(1, width / 1.4) * dim;
  const tip: TipState = {
    id: fromW + "->" + toW,
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    rows: edgeTipRows(edge),
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setCursor(true);
    tips(tip);
  };
  const onOut = () => {
    setCursor(false);
    tips(null);
  };
  return dashed ? (
    <lineSegments
      geometry={geo}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      <lineDashedMaterial
        color={color}
        transparent
        opacity={op}
        dashSize={0.6}
        gapSize={0.4}
        depthWrite={false}
      />
    </lineSegments>
  ) : (
    <lineSegments
      geometry={geo}
      onPointerOver={onOver}
      onPointerOut={onOut}
    >
      <lineBasicMaterial
        color={color}
        transparent
        opacity={op}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </lineSegments>
  );
}

/* ⟨CHUNK6⟩ — scene assembly + default export.  Maps the Layout3 skeleton
   onto the three view components authored in chunks 2–5, applies the
   whole-cluster focus rule from the 2-D matrix (focus currency → its galaxy
   frame, its nodes and every thread inside its cluster stay lit, the rest of
   the mesh falls back to ember opacity), mirrors the hover provenance tips
   as an in-scene Html overlay, and wraps everything in a damped free-orbit
   camera (stationary model — no idle drift) inside <Canvas> with radar-parity
   GL config (ACES filmic tone mapping, exposure 1.1).  Public contract matches
   the 2-D Constellation exactly (graph · onPickToken · focusCurrency) so
   the page's Zone-2 lens toggle can hot-swap the two renderers. */

function TipsOverlay({ tip }: { tip: TipState | null }) {
  if (!tip) return null;
  return (
    <Html
      position={[tip.x, tip.y, 0]}
      center
      zIndexRange={[60, 0]}
      style={{ pointerEvents: "none" }}
    >
      {/* hover provenance card — v2 (operator ruling Nov 8 2026): mono text
         scaled 8px → 13px and every row stretched edge-to-edge (label flush
         left, value flush right, long values wrap instead of overflowing) so
         the proof grid fills the transparent card — no dead air. */}
      <div className="-translate-y-1/2 w-[17rem] max-w-[70vw] rounded-sm border border-zinc-700/80 bg-black/85 px-2 py-1.5 font-mono text-[13px] leading-[1.5] text-zinc-400 shadow-[0_0_14px_rgba(0,0,0,0.75)]">
        {tip.rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-2">
            <span className="shrink-0 text-zinc-600">{k}</span>
            <span className="min-w-0 break-all text-right font-bold text-zinc-100">{v}</span>
          </div>
        ))}
      </div>
    </Html>
  );
}

function ConstellationScene({
  graph,
  onPickToken,
  focusCurrency,
  onEgoPin,
}: {
  graph: GraphPayload;
  onPickToken: (currency: string) => void;
  focusCurrency: string | null;
  onEgoPin?: (wallet: string) => void;
}) {
  const layout = useMemo(() => buildLayout3(graph), [graph]);
  const onEgo = onEgoPin ?? (() => undefined);
  const [tip, setTip] = useState<TipState | null>(null);
  const tips = useCallback((t: TipState | null) => setTip(t), []);
  const focus = focusCurrency || null;
  const litEdges = useMemo(() => {
    const s = new Set<string>();
    if (!focus) return s;
    graph.nodes.forEach((n) => {
      if (n.currency === focus) s.add(n.cluster_id);
    });
    return s;
  }, [graph, focus]);
  if (!layout) return null;
  return (
    <>
      <color attach="background" args={["#050508"]} />
      <fog attach="fog" args={["#050508", layout.fogNear, layout.fogFar]} />
      <Suspense fallback={null}>
        {layout.galaxies.map((g) => (
          <GalaxyView
            key={g.id}
            g={g}
            layout={layout}
            lit={!focus || g.currencies.split(" · ").indexOf(focus) !== -1}
            onPickToken={onPickToken}
          />
        ))}
        {layout.nodes.map((entry) => (
          <NodeMesh
            key={entry.node.role + "|" + entry.node.wallet_address}
            entry={entry}
            layout={layout}
            lit={!focus || entry.node.currency === focus}
            tips={tips}
            onPickToken={onPickToken}
            onEgo={onEgo}
          />
        ))}
        {layout.edges.map((entry, i) => (
          <EdgeView
            key={String(i)}
            entry={entry}
            lit={!focus || litEdges.has(entry.edge.cluster_id)}
            tips={tips}
          />
        ))}
        <TipsOverlay tip={tip} />
      </Suspense>
      {/* damped free orbit — stationary model: the constellation never spins
         itself; the camera only moves when the operator moves it. */}
      <OrbitControls
        makeDefault
        target={[0, layout.targetY, 0]}
        enableDamping
        dampingFactor={0.08}
        minDistance={layout.gR * 0.9}
        maxDistance={layout.camDist * 2.4}
      />
    </>
  );
}

export default function Constellation3D({
  graph,
  onPickToken,
  focusCurrency,
  onEgoPin,
}: {
  graph: GraphPayload;
  onPickToken: (currency: string) => void;
  focusCurrency: string | null;
  onEgoPin?: (wallet: string) => void;
}) {
  const layout = useMemo(() => buildLayout3(graph), [graph]);
  const camDist = layout ? layout.camDist : 42;
  const targetY = layout ? layout.targetY : 0;
  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{
          fov: 42,
          near: 0.1,
          far: 4000,
          position: [camDist * 0.14, targetY + camDist * 0.5, camDist],
        }}
        gl={{
          antialias: true,
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        onCreated={({ gl }) => {
          /* GL-context breadcrumb — a dead canvas that logs nothing here is
             a context-creation fault, not content. No dpr/powerPreference:
             both are black-canvas triggers on some Linux/Mesa clients;
             RadarCanvas3D / GravityWell ship without them. */
          console.info(
            "[Constellation3D] GL ready:",
            gl.capabilities.isWebGL2 ? "WebGL2" : "WebGL1"
          );
        }}
      >
        <ConstellationScene
          graph={graph}
          onPickToken={onPickToken}
          focusCurrency={focusCurrency}
          onEgoPin={onEgoPin}
        />
      </Canvas>
      {layout ? (
        <div className="pointer-events-none absolute bottom-2 left-2 font-mono text-[8px] tracking-widest text-zinc-600">
          {`CONSTELLATION-3D · ${layout.nodes.length}N/${layout.edges.length}E · ${
            layout.galaxies.length > 1 ? layout.galaxies.length + " GALAXIES" : "SINGLE"
          } · skeleton: +${layout.aggregate} holders elided`}
        </div>
      ) : null}
    </div>
  );
}







