/**
 * TypeScript runner for tools-suite/src/lib/studio-painter.py
 * Offline Harv-grade 2D Art, Landscape, Architecture, Cartoon Sprite & 3-Channel PBR Studio Painter.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PAINTER_SCRIPT = fileURLToPath(new URL('./studio-painter.py', import.meta.url))

export const PAINTER_MODES = [
  'pbr_nature_surface',
  'water_pack',
  'landscape_scene',
  'building_facade',
  'cartoon_sprite',
  'custom_canvas',
] as const

export const PAINTER_STYLES = {
  pbr_nature_surface: [
    'cobblestone', 'stone_masonry', 'clay_brick', 'oak_planks',
    'roof_terracotta', 'roof_slate', 'plaster_timber',
    'lush_grass', 'desert_sand', 'alpine_rock', 'asphalt_natural', 'bark',
  ],
  water_pack: ['alpine_lake', 'ocean_deep', 'tropical_lagoon', 'crystal_river', 'night_harbor'],
  landscape_scene: ['alpine_valley', 'coastal_bay', 'desert_dusk', 'rural_countryside', 'modern_skyline', 'moonlit_harbor'],
  building_facade: ['rural_cottage', 'mediterranean_villa', 'stone_citadel', 'modern_glass_tower', 'modern_apartment', 'market_shopfront'],
  cartoon_sprite: ['character_hero', 'character_npc', 'tree_stylized', 'house_cartoon', 'vehicle_side', 'vehicle_topdown', 'ui_badge'],
} as const

interface PySpec { exe: string; pre: string[] }

function pythonCandidates(): PySpec[] {
  const out: PySpec[] = []
  for (const envVar of [process.env.DSH_PYTHON, process.env.PYTHON_PATH]) {
    if (envVar && envVar.trim()) out.push({ exe: envVar.trim(), pre: [] })
  }
  out.push({ exe: 'python', pre: [] }, { exe: 'python3', pre: [] })
  if (process.platform === 'win32') out.push({ exe: 'py', pre: ['-3'] })
  return out
}

function runProc(exe: string, args: string[], timeoutMs: number): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { windowsHide: true })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', d => { if (stdout.length < 500_000) stdout += d.toString() })
    child.stderr.on('data', d => { if (stderr.length < 100_000) stderr += d.toString() })
    const timer = setTimeout(() => child.kill(), timeoutMs)
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: String(err) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }) })
  })
}

export interface StudioPainterRequest {
  mode: string
  style?: string
  outAbs: string
  size?: number
  width?: number
  height?: number
  seed?: number
  tintHex?: string
  primaryHex?: string
  accentHex?: string
  canvasSpec?: Record<string, unknown>
}

export async function runStudioPainter(req: StudioPainterRequest, workspaceRoot: string): Promise<Record<string, unknown>> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-painter-'))
  const payloadFile = path.join(tmpDir, 'req.json')
  try {
    await fs.writeFile(payloadFile, JSON.stringify({
      mode: req.mode,
      style: req.style ?? '',
      out: req.outAbs,
      size: req.size ?? 512,
      width: req.width ?? (req.mode === 'landscape_scene' ? 1024 : (req.size ?? 512)),
      height: req.height ?? (req.mode === 'landscape_scene' ? 576 : (req.size ?? 512)),
      seed: req.seed ?? 1337,
      tint_hex: req.tintHex ?? null,
      primary_hex: req.primaryHex ?? null,
      accent_hex: req.accentHex ?? null,
      canvas_spec: req.canvasSpec ?? null,
    }), 'utf8')

    let lastErr = 'Python + Pillow/NumPy not available'
    for (const cand of pythonCandidates()) {
      const res = await runProc(cand.exe, [...cand.pre, PAINTER_SCRIPT, payloadFile], 90_000)
      const trimmed = res.stdout.trim()
      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed) as Record<string, unknown>
          if (parsed.ok === true && parsed.files && typeof parsed.files === 'object') {
            const relFiles: Record<string, string> = {}
            for (const [k, v] of Object.entries(parsed.files as Record<string, string>)) {
              relFiles[k] = path.relative(workspaceRoot, v).replace(/\\/g, '/')
            }
            return { ...parsed, files: relFiles }
          }
          return parsed
        } catch {
          lastErr = res.stderr || trimmed.slice(0, 400)
        }
      } else {
        lastErr = (res.stderr || trimmed || `exit ${res.code}`).slice(0, 400)
      }
    }
    return { ok: false, error: `studio_painter failed: ${lastErr}` }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}
