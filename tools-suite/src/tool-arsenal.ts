/**
 * tool-arsenal.ts — Cordis plugin exposing the 250-Tool 3D, 2D & Engineering Arsenal
 * via 13 API-safe, zero-bloat Domain Workbenches + Pipeline Runner (`studio_toolbox`).
 *
 * Why 13 Domain Workbenches instead of 250 flat top-level schemas:
 *   - Keeps active top-level LLM schemas well under the 128-tool OpenAI/API ceiling
 *     (55 core + 13 workbenches = 68 tools-suite schemas), avoiding HTTP 400 failures
 *     and ~45k-token prompt bloat while exposing EVERY single one of the 195 specialized
 *     3D (156, 80%) and 2D (39, 20%) tools as explicit enum targets + atomic pipeline chains!
 *   - Zero design bias: every tool is style-agnostic and parameter-driven.
 */
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import {
  ARSENAL_DOMAINS, ARSENAL_STATS,
  listToolsByDomain, searchArsenalCatalog, getArsenalTool, runArsenalTool, runArsenalChain,
  type ChainStep,
} from './lib/arsenal-registry.ts'
import { resolveBlender } from './tool-blender.ts'

export const name = 'tool-arsenal'
export const inject = ['tools']

function resolveWorkspace(exec: unknown): string {
  const cwd = (exec as { agent?: { session?: { header?: { cwd?: string } } } })?.agent?.session?.header?.cwd
  if (typeof cwd === 'string' && cwd !== '') return cwd
  return process.cwd()
}

export function apply(ctx: Context): void {
  const tools = (ctx as unknown as { tools: { register(def: unknown): () => void } }).tools

  // 1) Master discovery, schema inspection & multi-tool atomic pipeline runner
  ctx.effect(() => tools.register(defineTool({
    name: 'studio_toolbox',
    description:
      `Master controller for the ${ARSENAL_STATS.total}-tool 3D/2D/Engineering Arsenal (${ARSENAL_STATS.core} core + ${ARSENAL_STATS.added3d} advanced 3D [80%] + ${ARSENAL_STATS.added2d} advanced 2D [20%]). `
      + 'All tools are style-agnostic helpers — never locked to a single visual theme. '
      + 'Use action="search" to discover tools, "describe" for parameter hints, "run" to invoke any tool by exact id, or "chain" to run up to 16 tools sequentially in one atomic call.',
    parameters: {
      action: { type: 'string', required: true, enum: ['stats', 'search', 'describe', 'run', 'chain'], description: 'Operation: stats | search | describe | run | chain' },
      query: { type: 'string', description: 'Search keywords across EN/AR/ZH names & descriptions' },
      dimension: { type: 'string', enum: ['all', '3d', '2d', 'core'], description: 'Optional dimension filter' },
      domain: { type: 'string', description: 'Optional domain filter (e.g. mesh_forge_3d, art_atlas_2d)' },
      tool: { type: 'string', description: 'Exact tool id for action="describe" or action="run"' },
      params: { type: 'json', description: 'Open creative & technical parameters object for action="run"' },
      steps: { type: 'json', description: 'Ordered pipeline steps [{ tool, params }] array for action="chain"' },
    },
    output: { schema: { type: 'json' }, render: (_a: unknown, v: unknown) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(input: Record<string, unknown>, exec: unknown) {
      const action = String(input.action ?? 'stats')
      const workspaceRoot = resolveWorkspace(exec)
      if (action === 'stats') {
        return {
          ok: true,
          stats: ARSENAL_STATS,
          domains: ARSENAL_DOMAINS.map(d => ({
            id: d.id,
            dimension: d.dimension,
            titleEn: d.titleEn,
            count: listToolsByDomain(d.id).length,
          })),
        }
      }
      if (action === 'search') {
        const hits = searchArsenalCatalog({
          query: typeof input.query === 'string' ? input.query : undefined,
          dimension: typeof input.dimension === 'string' ? input.dimension : undefined,
          domain: typeof input.domain === 'string' ? input.domain : undefined,
          limit: 40,
        })
        return {
          ok: true,
          totalCatalog: ARSENAL_STATS.total,
          matched: hits.length,
          tools: hits.map(h => ({ id: h.id, domain: h.domain, dimension: h.dimension, titleEn: h.titleEn, summaryEn: h.summaryEn, paramsHint: h.paramsHint })),
        }
      }
      if (action === 'describe') {
        const id = String(input.tool ?? '')
        const def = getArsenalTool(id)
        if (!def) return { ok: false, error: `Unknown tool: ${id}` }
        return {
          ok: true,
          id: def.id, domain: def.domain, dimension: def.dimension, backend: def.backend,
          titleEn: def.titleEn, titleAr: def.titleAr, titleZh: def.titleZh,
          summaryEn: def.summaryEn, summaryAr: def.summaryAr, summaryZh: def.summaryZh,
          paramsHint: def.paramsHint,
        }
      }
      const blenderExe = await resolveBlender().catch(() => null)
      if (action === 'run') {
        const id = String(input.tool ?? '')
        return runArsenalTool(id, (input.params as Record<string, unknown>) ?? {}, { workspaceRoot, blenderExe })
      }
      if (action === 'chain') {
        const steps = Array.isArray(input.steps) ? input.steps as ChainStep[] : []
        return runArsenalChain(steps, { workspaceRoot, blenderExe })
      }
      return { ok: false, error: `Unsupported action: ${action}` }
    },
  })))

  // 2) Register the 12 Specialized Domain Workbenches (10 3D [156 tools] + 2 2D [39 tools])
  for (const domain of ARSENAL_DOMAINS) {
    const domainTools = listToolsByDomain(domain.id)
    const ids = domainTools.map(t => t.id)
    ctx.effect(() => tools.register(defineTool({
      name: domain.id,
      description:
        `${domain.titleEn} (${domainTools.length} ${domain.dimension.toUpperCase()} tools, style-agnostic): ${domain.summaryEn} `
        + `Pass tool=<one of ${domainTools.length} ids> and params={...}.`,
      parameters: {
        tool: { type: 'string', required: true, enum: ids, description: `Target ${domain.dimension.toUpperCase()} tool inside ${domain.id}` },
        params: { type: 'json', description: 'Tool-specific creative & technical parameters (open palette/proportions/engine)' },
      },
      output: { schema: { type: 'json' }, render: (_a: unknown, v: unknown) => [{ type: 'text', text: JSON.stringify(v) }] },
      async execute(input: Record<string, unknown>, exec: unknown) {
        const toolId = String(input.tool ?? '')
        if (!ids.includes(toolId)) {
          return { ok: false, error: `Tool '${toolId}' does not belong to ${domain.id}. Valid: ${ids.join(', ')}` }
        }
        const workspaceRoot = resolveWorkspace(exec)
        const blenderExe = await resolveBlender().catch(() => null)
        return runArsenalTool(toolId, (input.params as Record<string, unknown>) ?? {}, { workspaceRoot, blenderExe })
      },
    })))
  }
}
