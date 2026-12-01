/**
 * arsenal-registry.ts — Unified 250-Tool Built-In Registry & Pipeline Execution Engine.
 *
 * Composition (exact):
 *   - 55 Core Tools (existing first-class plugins)
 *   - 156 Advanced 3D Tools across 10 specialized 3D domains (80.0% of additions)
 *   - 39 Advanced 2D Tools across 2 specialized 2D domains (20.0% of additions)
 *   = 250 Built-In 3D, 2D, and Engineering Tools (Zero stylistic lock-in!)
 */
import {
  ARSENAL_DOMAINS, CORE_55_CATALOG,
  type ArsenalToolDef, type ArsenalDomainId, type ArsenalRunContext, type ArsenalResult, type CatalogEntry,
} from './arsenal-types.ts'
import { ARSENAL_3D_GEOMETRY_TOOLS } from './arsenal-3d-geometry.ts'
import { ARSENAL_3D_MATERIALS_TOOLS } from './arsenal-3d-materials.ts'
import { ARSENAL_3D_MOTION_TOOLS } from './arsenal-3d-motion.ts'
import { ARSENAL_3D_WORLD_TOOLS } from './arsenal-3d-world.ts'
import { ARSENAL_3D_CINE_OPT_TOOLS } from './arsenal-3d-cine-opt.ts'
import { ARSENAL_2D_TOOLS } from './arsenal-2d-suite.ts'

export const ARSENAL_195_TOOLS: readonly ArsenalToolDef[] = [
  ...ARSENAL_3D_GEOMETRY_TOOLS,
  ...ARSENAL_3D_MATERIALS_TOOLS,
  ...ARSENAL_3D_MOTION_TOOLS,
  ...ARSENAL_3D_WORLD_TOOLS,
  ...ARSENAL_3D_CINE_OPT_TOOLS,
  ...ARSENAL_2D_TOOLS,
]

const ARSENAL_MAP = new Map<string, ArsenalToolDef>()
for (const t of ARSENAL_195_TOOLS) {
  if (ARSENAL_MAP.has(t.id)) throw new Error(`Duplicate arsenal tool id: ${t.id}`)
  ARSENAL_MAP.set(t.id, t)
}

export const ALL_250_CATALOG: readonly CatalogEntry[] = [
  ...CORE_55_CATALOG,
  ...ARSENAL_195_TOOLS.map((t): CatalogEntry => ({
    id: t.id,
    domain: t.domain,
    dimension: t.dimension,
    backend: t.backend,
    titleEn: t.titleEn,
    titleAr: t.titleAr,
    titleZh: t.titleZh,
    summaryEn: t.summaryEn,
    summaryAr: t.summaryAr,
    summaryZh: t.summaryZh,
    paramsHint: t.paramsHint,
    source: 'arsenal',
  })),
]

const added3d = ARSENAL_195_TOOLS.filter(t => t.dimension === '3d').length
const added2d = ARSENAL_195_TOOLS.filter(t => t.dimension === '2d').length

export const ARSENAL_STATS = {
  total: ALL_250_CATALOG.length,
  core: CORE_55_CATALOG.length,
  added: ARSENAL_195_TOOLS.length,
  added3d,
  added2d,
  added3dPercent: Math.round((added3d / Math.max(1, ARSENAL_195_TOOLS.length)) * 100),
  added2dPercent: Math.round((added2d / Math.max(1, ARSENAL_195_TOOLS.length)) * 100),
  domains: ARSENAL_DOMAINS.length,
} as const

export function getArsenalTool(id: string): ArsenalToolDef | undefined {
  return ARSENAL_MAP.get(id)
}

export function listToolsByDomain(domain: ArsenalDomainId): ArsenalToolDef[] {
  return ARSENAL_195_TOOLS.filter(t => t.domain === domain)
}

export function searchArsenalCatalog(opts: { query?: string; dimension?: string; domain?: string; source?: string; limit?: number } = {}): CatalogEntry[] {
  const q = (opts.query ?? '').trim().toLowerCase()
  const dim = (opts.dimension ?? '').trim().toLowerCase()
  const dom = (opts.domain ?? '').trim().toLowerCase()
  const src = (opts.source ?? '').trim().toLowerCase()
  const limit = Math.max(1, Math.min(300, opts.limit ?? 250))

  const matched = ALL_250_CATALOG.filter((item) => {
    if (dim && dim !== 'all' && item.dimension !== dim) return false
    if (dom && dom !== 'all' && item.domain.toLowerCase() !== dom) return false
    if (src && src !== 'all' && item.source !== src) return false
    if (!q) return true
    const hay = `${item.id} ${item.domain} ${item.titleEn} ${item.titleAr} ${item.titleZh} ${item.summaryEn} ${item.summaryAr} ${item.summaryZh} ${item.backend}`.toLowerCase()
    return q.split(/\s+/).every(tok => hay.includes(tok))
  })
  return matched.slice(0, limit)
}

export async function runArsenalTool(
  toolId: string,
  params: Record<string, unknown>,
  ctx: ArsenalRunContext,
): Promise<ArsenalResult> {
  const tool = ARSENAL_MAP.get(toolId)
  if (!tool) {
    return {
      ok: false,
      tool: toolId,
      domain: 'mesh_forge_3d',
      summary: `Unknown arsenal tool: ${toolId}`,
      error: `Tool '${toolId}' not found in the 195-tool Arsenal (use studio_toolbox search to inspect all 250 tools).`,
    }
  }
  try {
    return await tool.execute(params ?? {}, ctx)
  } catch (err) {
    return {
      ok: false,
      tool: toolId,
      domain: tool.domain,
      summary: `Tool '${toolId}' failed: ${err instanceof Error ? err.message : String(err)}`,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

export interface ChainStep {
  tool: string
  params?: Record<string, unknown>
}

export async function runArsenalChain(
  steps: ChainStep[],
  ctx: ArsenalRunContext,
): Promise<{ ok: boolean; completed: number; total: number; files: string[]; results: ArsenalResult[] }> {
  const capped = steps.slice(0, 16)
  const results: ArsenalResult[] = []
  const files: string[] = []
  let ok = true
  for (const step of capped) {
    const res = await runArsenalTool(step.tool, step.params ?? {}, ctx)
    results.push(res)
    if (res.files) files.push(...res.files)
    if (!res.ok) { ok = false; break }
  }
  return { ok, completed: results.filter(r => r.ok).length, total: capped.length, files: [...new Set(files)], results }
}

export { ARSENAL_DOMAINS, CORE_55_CATALOG }
