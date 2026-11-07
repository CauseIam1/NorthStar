import type { StellarTheme } from './StellarCanvas'

// ── Deep XRP Blues (Matrix Page) ──────────────────────────────────────────

export const MATRIX_THEME: StellarTheme = {
  background: '#0a0e1a',
  grid: '#1e293b',
  ambientParticle: '#38bdf8',
  ambientLight: '#1e293b',
  coreLight: {
    color: '#38bdf8',
    intensity: 2,
    distance: 15,
  },
  categories: {
    xrp_core: {
      color: '#38bdf8',
      pulseSpeed: 1.0,
      pulseAmp: 0.04,
      radius: 0.6,
    },
    volcanic: {
      color: '#f97316',
      pulseSpeed: 2.5,
      pulseAmp: 0.07,
      radius: (value: number) => 0.25 + value * 0.0002,
      volcanicParticles: true,
    },
    stratus: {
      color: '#a78bfa',
      pulseSpeed: 1.5,
      pulseAmp: 0.04,
      radius: 0.2,
      pondRings: true,
    },
    isolated: {
      color: '#94a3b8',
      pulseSpeed: 0.8,
      pulseAmp: 0.03,
      radius: 0.15,
    },
    default: {
      color: '#64748b',
      pulseSpeed: 0.6,
      pulseAmp: 0.02,
      radius: 0.12,
    },
  },
}

// ── Bioluminescent Cyans (Bot Page) ────────────────────────────────────────

export const BOT_THEME: StellarTheme = {
  background: '#061218',
  grid: '#0f2b33',
  ambientParticle: '#22d3ee',
  ambientLight: '#0f2b33',
  coreLight: {
    color: '#22d3ee',
    intensity: 2.5,
    distance: 15,
  },
  categories: {
    xrp_core: {
      color: '#22d3ee',
      pulseSpeed: 1.0,
      pulseAmp: 0.04,
      radius: 0.6,
    },
    volcanic: {
      color: '#2dd4bf',
      pulseSpeed: 2.5,
      pulseAmp: 0.07,
      radius: (value: number) => 0.25 + value * 0.0002,
      volcanicParticles: true,
    },
    stratus: {
      color: '#34d399',
      pulseSpeed: 1.5,
      pulseAmp: 0.04,
      radius: 0.2,
      pondRings: true,
    },
    isolated: {
      color: '#0d9488',
      pulseSpeed: 0.8,
      pulseAmp: 0.03,
      radius: 0.15,
    },
    default: {
      color: '#0d9488',
      pulseSpeed: 0.6,
      pulseAmp: 0.02,
      radius: 0.12,
    },
  },
}

// ── Tactical Purples (Radar Page) ──────────────────────────────────────────

export const RADAR_THEME: StellarTheme = {
  background: '#0d0814',
  grid: '#1e1033',
  ambientParticle: '#a855f7',
  ambientLight: '#1e1033',
  coreLight: {
    color: '#a855f7',
    intensity: 2,
    distance: 15,
  },
  categories: {
    xrp_core: {
      color: '#a855f7',
      pulseSpeed: 1.0,
      pulseAmp: 0.04,
      radius: 0.6,
    },
    volcanic: {
      color: '#c084fc',
      pulseSpeed: 2.5,
      pulseAmp: 0.07,
      radius: (value: number) => 0.25 + value * 0.0002,
      volcanicParticles: true,
    },
    stratus: {
      color: '#d8b4fe',
      pulseSpeed: 1.5,
      pulseAmp: 0.04,
      radius: 0.2,
      pondRings: true,
    },
    isolated: {
      color: '#7c3aed',
      pulseSpeed: 0.8,
      pulseAmp: 0.03,
      radius: 0.15,
    },
  },
}