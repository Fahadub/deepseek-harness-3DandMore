/**
 * Offline 16-bit 44.1kHz PCM WAV Procedural Game SFX Synthesizer.
 * Zero external dependencies — generates realistic game audio in <20ms directly
 * into <workspace>/assets/audio/*.wav for Godot, Three.js, Unity, Phaser, Solarus, Python.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

export const SFX_PRESETS = [
  'footstep_stone',
  'footstep_grass',
  'gunshot',
  'laser',
  'sword_slash',
  'hit_impact',
  'explosion',
  'pickup_coin',
  'door_open',
  'jump',
  'land',
  'ui_click',
  'engine_hum',
  'wind_ambient',
  'victory_chime',
  'gameover_tone',
] as const

export type SfxPreset = (typeof SFX_PRESETS)[number]

const SAMPLE_RATE = 44100

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function defaultDuration(preset: SfxPreset): number {
  switch (preset) {
    case 'ui_click': return 0.08
    case 'footstep_stone': return 0.14
    case 'footstep_grass': return 0.18
    case 'land': return 0.22
    case 'jump': return 0.26
    case 'hit_impact': return 0.24
    case 'sword_slash': return 0.28
    case 'laser': return 0.30
    case 'gunshot': return 0.42
    case 'pickup_coin': return 0.45
    case 'door_open': return 0.85
    case 'explosion': return 1.25
    case 'victory_chime': return 1.10
    case 'gameover_tone': return 1.15
    case 'engine_hum': return 1.50
    case 'wind_ambient': return 2.00
  }
}

function synthesizeSamples(preset: SfxPreset, durationS: number, pitchScale: number, volume: number, seed: number): Float32Array {
  const n = Math.max(1024, Math.min(SAMPLE_RATE * 6, Math.round(durationS * SAMPLE_RATE)))
  const buf = new Float32Array(n)
  const rand = mulberry32(seed)
  let lp = 0
  let lp2 = 0
  let phase = 0
  let phase2 = 0
  const twoPi = Math.PI * 2

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE
    const u = i / n
    const noise = rand() * 2 - 1
    let sample = 0

    switch (preset) {
      case 'footstep_stone': {
        const env = Math.exp(-t * 36)
        lp = lp * 0.65 + noise * 0.35
        const thud = Math.sin(twoPi * (115 * pitchScale) * Math.exp(-t * 14) * t) * Math.exp(-t * 42)
        sample = (lp * 0.7 + thud * 0.9) * env
        break
      }
      case 'footstep_grass': {
        const env = Math.sin(Math.min(1, t / 0.03) * Math.PI * 0.5) * Math.exp(-t * 18)
        lp = lp * 0.45 + noise * 0.55
        const hp = noise - lp
        sample = (lp * 0.45 + hp * 0.55) * env * 0.85
        break
      }
      case 'gunshot': {
        const crack = Math.exp(-t * 65) * noise
        const boom = Math.sin(twoPi * (140 * pitchScale) * Math.exp(-t * 12) * t) * Math.exp(-t * 16)
        lp = lp * 0.84 + noise * 0.16
        const tail = lp * Math.exp(-t * 7.5)
        sample = Math.tanh((crack * 1.4 + boom * 1.1 + tail * 0.75) * 1.35)
        break
      }
      case 'laser': {
        const freq = (1350 * Math.exp(-t * 11) + 140) * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        const env = Math.exp(-t * 8.5)
        sample = (Math.sin(phase) * 0.65 + Math.sign(Math.sin(phase * 1.01)) * 0.25) * env
        break
      }
      case 'sword_slash': {
        const env = Math.sin(Math.min(1, u / 0.22) * Math.PI * 0.5) * Math.exp(-Math.max(0, t - 0.04) * 14)
        const alpha = 0.08 + 0.38 * Math.exp(-t * 9)
        lp = lp * (1 - alpha) + noise * alpha
        const metallic = Math.sin(twoPi * (880 * pitchScale) * t) * Math.exp(-t * 22) * 0.28
        sample = ((noise - lp) * 0.9 + metallic) * env
        break
      }
      case 'hit_impact': {
        const thump = Math.sin(twoPi * (160 * pitchScale) * Math.exp(-t * 22) * t) * Math.exp(-t * 20)
        lp = lp * 0.75 + noise * 0.25
        sample = Math.tanh((thump * 1.3 + lp * Math.exp(-t * 30) * 0.9) * 1.2)
        break
      }
      case 'explosion': {
        lp = lp * 0.94 + noise * 0.06
        lp2 = lp2 * 0.985 + lp * 0.015
        const rumble = Math.sin(twoPi * (58 * pitchScale) * Math.exp(-t * 2.5) * t) * Math.exp(-t * 3.2)
        const burst = noise * Math.exp(-t * 14) * 0.6
        sample = Math.tanh((lp2 * 4.5 + rumble * 0.9 + burst) * Math.exp(-t * 2.1) * 1.4)
        break
      }
      case 'pickup_coin': {
        const f1 = 987.77 * pitchScale
        const f2 = 1318.51 * pitchScale
        const freq = t < 0.085 ? f1 : f2
        phase += twoPi * freq / SAMPLE_RATE
        const env = Math.exp(-(t < 0.085 ? t : t - 0.085) * 9.5)
        sample = (Math.sin(phase) * 0.75 + Math.sin(phase * 2) * 0.2) * env
        break
      }
      case 'door_open': {
        const creakFreq = (190 + 130 * Math.sin(t * 9.5) + 80 * u) * pitchScale
        phase += twoPi * creakFreq / SAMPLE_RATE
        const env = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - u * 0.85)
        const latch = t > durationS - 0.12 ? Math.sin(twoPi * 95 * (t - (durationS - 0.12))) * Math.exp(-(t - (durationS - 0.12)) * 35) * 0.8 : 0
        sample = (Math.tanh(Math.sin(phase) * 2.2) * 0.35 + Math.sin(phase * 2.5) * 0.15) * env + latch
        break
      }
      case 'jump': {
        const freq = (190 + 420 * Math.pow(u, 0.75)) * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        const env = Math.sin(Math.min(1, u * 6) * Math.PI * 0.5) * Math.exp(-t * 8)
        sample = (Math.sin(phase) * 0.7 + Math.sin(phase * 0.5) * 0.3) * env
        break
      }
      case 'land': {
        const freq = (110 * Math.exp(-t * 16) + 42) * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        lp = lp * 0.86 + noise * 0.14
        sample = (Math.sin(phase) * 0.85 + lp * 0.75) * Math.exp(-t * 18)
        break
      }
      case 'ui_click': {
        const freq = (1450 * Math.exp(-t * 45) + 450) * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        sample = Math.sin(phase) * Math.exp(-t * 58)
        break
      }
      case 'engine_hum': {
        const base = 78 * pitchScale * (1 + 0.06 * Math.sin(twoPi * 3.0 * t))
        phase += twoPi * base / SAMPLE_RATE
        phase2 += twoPi * (base * 2.0) / SAMPLE_RATE
        const fade = Math.min(1, t / 0.06) * Math.min(1, (durationS - t) / 0.08)
        lp = lp * 0.92 + noise * 0.08
        sample = (Math.tanh(Math.sin(phase) * 1.8) * 0.45 + Math.sin(phase2) * 0.3 + lp * 0.25) * fade
        break
      }
      case 'wind_ambient': {
        const mod = 0.025 + 0.035 * (0.5 + 0.5 * Math.sin(twoPi * 0.45 * t))
        lp = lp * (1 - mod) + noise * mod
        lp2 = lp2 * 0.96 + lp * 0.04
        const fade = Math.min(1, t / 0.15) * Math.min(1, (durationS - t) / 0.2)
        sample = Math.tanh(lp2 * 6.5) * 0.7 * fade
        break
      }
      case 'victory_chime': {
        const notes = [523.25, 659.25, 783.99, 1046.5]
        const step = Math.min(notes.length - 1, Math.floor(t / 0.14))
        const localT = t - step * 0.14
        const freq = notes[step] * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        const env = Math.exp(-localT * (step === notes.length - 1 ? 3.2 : 8.0))
        sample = (Math.sin(phase) * 0.65 + Math.sin(phase * 2) * 0.22 + Math.sin(phase * 3) * 0.08) * env
        break
      }
      case 'gameover_tone': {
        const notes = [392.0, 349.23, 311.13, 261.63]
        const step = Math.min(notes.length - 1, Math.floor(t / 0.22))
        const localT = t - step * 0.22
        const freq = notes[step] * pitchScale
        phase += twoPi * freq / SAMPLE_RATE
        const env = Math.exp(-localT * (step === notes.length - 1 ? 2.8 : 5.5))
        sample = (Math.sin(phase) * 0.7 + Math.sin(phase * 0.5) * 0.25) * env
        break
      }
    }
    buf[i] = Math.max(-1, Math.min(1, sample * volume))
  }

  // Subtle short studio tail/reverb comb for spatial realism on impact/weapons
  if (preset === 'gunshot' || preset === 'explosion' || preset === 'sword_slash' || preset === 'victory_chime') {
    const delay = Math.round(SAMPLE_RATE * 0.037)
    for (let i = delay; i < n; i++) {
      buf[i] = Math.max(-1, Math.min(1, buf[i] + buf[i - delay] * 0.26))
    }
  }
  return buf
}

function encodeWav16Mono(samples: Float32Array, sampleRate: number): Buffer {
  const dataBytes = samples.length * 2
  const out = Buffer.alloc(44 + dataBytes)
  out.write('RIFF', 0, 'ascii')
  out.writeUInt32LE(36 + dataBytes, 4)
  out.write('WAVE', 8, 'ascii')
  out.write('fmt ', 12, 'ascii')
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20) // PCM
  out.writeUInt16LE(1, 22) // Mono
  out.writeUInt32LE(sampleRate, 24)
  out.writeUInt32LE(sampleRate * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36, 'ascii')
  out.writeUInt32LE(dataBytes, 40)
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    out.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2)
  }
  return out
}

export async function generateSfxWav(opts: {
  preset: string
  outAbs: string
  durationS?: number
  pitchScale?: number
  volume?: number
  seed?: number
}) {
  const preset = opts.preset.trim().toLowerCase() as SfxPreset
  if (!(SFX_PRESETS as readonly string[]).includes(preset)) {
    throw new Error('Unknown SFX preset: ' + opts.preset + '. Available: ' + SFX_PRESETS.join(', '))
  }
  const durationS = opts.durationS !== undefined && Number.isFinite(opts.durationS)
    ? Math.max(0.04, Math.min(6.0, opts.durationS))
    : defaultDuration(preset)
  const pitchScale = opts.pitchScale !== undefined && Number.isFinite(opts.pitchScale)
    ? Math.max(0.4, Math.min(2.5, opts.pitchScale))
    : 1.0
  const volume = opts.volume !== undefined && Number.isFinite(opts.volume)
    ? Math.max(0.05, Math.min(1.0, opts.volume))
    : 0.85
  const seed = opts.seed !== undefined && Number.isFinite(opts.seed) ? Math.floor(opts.seed) : 1337

  const samples = synthesizeSamples(preset, durationS, pitchScale, volume, seed)
  const wav = encodeWav16Mono(samples, SAMPLE_RATE)
  await fs.mkdir(path.dirname(opts.outAbs), { recursive: true })
  await fs.writeFile(opts.outAbs, wav)
  return {
    ok: true,
    preset,
    sample_rate: SAMPLE_RATE,
    channels: 1,
    bit_depth: 16,
    duration_s: Number((samples.length / SAMPLE_RATE).toFixed(3)),
    file_bytes: wav.length,
  }
}
