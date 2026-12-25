/**
 * Tools suite — permanent project memory.
 * Ports FAHAD IDE's [MEMORY] key=value feature: cross-session key/value
 * storage scoped to each workspace, exposed as a model-facing tool and a
 * /memory slash command. Stored under <workspace>/.dsh-tools/memory.json.
 */
import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { CommandResult } from '@deepseek-ai/dsh-commands'
import { toolsDirFor, readJson, writeJson } from './lib/util.ts'
import {
  SHARD_NAMES,
  type ShardName,
  recordCheckpoint,
  recallContext,
  compressDigest,
  runDeepThinkGate,
  getLedgerStatus,
  loadLedger,
  buildLosslessDigest,
} from './lib/context-memory-loop.ts'

export const name = 'tool-memory'
export const inject = ['tools', 'commands']

type MemoryMap = Record<string, string>

function memoryFile(workspaceRoot: string): string {
  return path.join(toolsDirFor(workspaceRoot), 'memory.json')
}

async function loadMemory(workspaceRoot: string): Promise<MemoryMap> {
  return readJson<MemoryMap>(memoryFile(workspaceRoot), {})
}

function resolveWorkspace(exec: { agent?: { session: { header: { cwd?: string } } } }): string {
  const cwd = exec.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') throw new Error('no workspace selected for this session')
  return cwd
}

export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'memory',
    description:
      'Permanent project memory for this workspace. Survives across sessions. ' +
      'Use it to record durable facts: decisions, conventions, credentials locations, ' +
      'user preferences, architecture notes. Ops: set (key+value), get (key), list, delete (key).',
    parameters: {
      op: { type: 'string', required: true, description: 'One of: set | get | list | delete' },
      key: { type: 'string', description: 'Memory key (required for set/get/delete)' },
      value: { type: 'string', description: 'Value to store (required for set)' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const root = resolveWorkspace(exec as never)
      const file = memoryFile(root)
      const memory = await loadMemory(root)
      const key = (args.key ?? '').trim()
      switch (args.op) {
        case 'set': {
          if (key === '') throw new Error('memory set requires key')
          memory[key] = args.value ?? ''
          await writeJson(file, memory)
          return `memory set: ${key}`
        }
        case 'get': {
          if (key === '') throw new Error('memory get requires key')
          const value = memory[key]
          return value === undefined ? `no memory for key: ${key}` : `${key} = ${value}`
        }
        case 'delete': {
          if (key === '') throw new Error('memory delete requires key')
          if (!(key in memory)) return `no memory for key: ${key}`
          delete memory[key]
          await writeJson(file, memory)
          return `memory deleted: ${key}`
        }
        case 'list': {
          const keys = Object.keys(memory)
          if (keys.length === 0) return 'project memory is empty'
          return keys.map(k => `${k} = ${memory[k]}`).join('\n')
        }
        default:
          throw new Error(`unknown memory op: ${args.op}`)
      }
    },
  }))

  ctx.commands.register({
    name: 'memory',
    description: 'Show this workspace\'s permanent project memory (Tools suite)',
    input: { hint: '[key]' },
    handler: async (invocation): Promise<CommandResult> => {
      try {
        const root = resolveWorkspace({ agent: invocation.agent })
        const memory = await loadMemory(root)
        const key = invocation.rawInput.trim()
        if (key !== '') {
          const value = memory[key]
          return { kind: 'success', text: value === undefined ? `لا توجد ذاكرة للمفتاح: ${key}` : `${key} = ${value}` }
        }
        const keys = Object.keys(memory)
        if (keys.length === 0) {
          return { kind: 'success', text: 'ذاكرة المشروع فارغة. استخدم أداة memory (op=set) لتخزين معلومات دائمة.' }
        }
        return { kind: 'success', text: keys.map(k => `${k} = ${memory[k]}`).join('\n') }
      } catch (err) {
        return { kind: 'error', text: `memory command failed: ${String(err)}` }
      }
    },
  })

  // 5× Context Expansion, Lossless Hierarchical Compaction & Deep-Thinking Loop Tool
  ctx.tools.register(defineTool({
    name: 'context_loop',
    description:
      '5× Context Expansion (1M -> 5M+ effective working memory), Lossless Phase Compaction & 6-Axis Deep-Thinking Engineering Gate. ' +
      'Prevents ANY model from forgetting architecture contracts, exact 3D/2D coordinates, asset dimensions, collider bounds, user exclusions, or solved bugs across multi-hour loops & compactions. ' +
      'Ops: "deep_think" (6-axis pre-build reasoning gate scoring physics, reflections, camera/cockpit, collision/slopes, desktop+mobile controls & vision QA plan), ' +
      '"checkpoint" (losslessly index typed facts into shards [' + SHARD_NAMES.join(', ') + '] and compact history), ' +
      '"recall" (BM25 topic-filtered retrieval within strict token budget), ' +
      '"compress_digest" (ultra-dense lossless handoff digest for compaction survival), ' +
      '"status" (cumulative tokens absorbed, effective context multiplier & shard counts).',
    parameters: {
      op: { type: 'string', required: true, description: 'deep_think | checkpoint | recall | compress_digest | status' },
      phase: { type: 'string', description: 'For checkpoint: current milestone name (e.g. world_build, vehicle_ai, qa_pass)' },
      summary: { type: 'string', description: 'For checkpoint: dense summary of what was built/verified in this loop' },
      facts: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'For checkpoint: array of { shard, key, summary, tags?, priority? ("critical"|"high"|"normal") }' },
      completed: { type: 'array', items: { type: 'string' }, description: 'For checkpoint: completed checklist items' },
      next_actions: { type: 'array', items: { type: 'string' }, description: 'For checkpoint: exact next actions for the next loop' },
      resolve_risks: { type: 'array', items: { type: 'string' }, description: 'For checkpoint: open_risks keys now fixed & verified' },
      raw_tokens_absorbed: { type: 'number', description: 'Optional raw token volume condensed by this checkpoint' },
      query: { type: 'string', description: 'For recall: topic/keywords to retrieve (Arabic or English)' },
      shards: { type: 'array', items: { type: 'string' }, description: 'For recall: optional subset of shards to search' },
      max_tokens: { type: 'number', description: 'For recall/compress_digest: token budget (default 1600..2000)' },
      goal: { type: 'string', description: 'For deep_think: clear statement of what is being built or fixed' },
      genre: { type: 'string', description: 'For deep_think: game genre (e.g. racing, tps, rpg, platformer, strategy, 2d)' },
      engine: { type: 'string', description: 'For deep_think: target engine (godot, three, blender, phaser, unity, unreal)' },
      physics_invariants: { type: 'string', description: 'For deep_think: slope gravity, steering/AI headway, jump/climb, fixed dt' },
      visual_and_reflections: { type: 'string', description: 'For deep_think: natural colors, PBR roughness, envMapIntensity, sky/water, anti-glare' },
      camera_and_cockpit: { type: 'string', description: 'For deep_think: chase/orbit/cockpit near clip, windshield, slope pitch, speed FOV' },
      collision_and_slopes: { type: 'string', description: 'For deep_think: solid non-penetrating colliders for buildings/cars/entities & step/slope limits' },
      controls_mobile_desktop: { type: 'string', description: 'For deep_think: desktop keyboard/mouse + mobile adaptive touch sticks/pedals & blur reset' },
      vision_verification_plan: { type: 'string', description: 'For deep_think: exact views/angles to capture & inspect via render_audit & physics_and_camera_audit' },
      risks: { type: 'array', items: { type: 'string' }, description: 'For deep_think: concrete defect risks to guard against' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      const root = resolveWorkspace(exec as never)
      const op = String(args.op ?? '').trim().toLowerCase()
      switch (op) {
        case 'checkpoint':
          return recordCheckpoint(root, {
            phase: String(args.phase ?? 'build'),
            summary: String(args.summary ?? ''),
            facts: Array.isArray(args.facts) ? (args.facts as never[]) : [],
            completed: Array.isArray(args.completed) ? args.completed.map(String) : [],
            nextActions: Array.isArray(args.next_actions) ? args.next_actions.map(String) : [],
            resolveRisks: Array.isArray(args.resolve_risks) ? args.resolve_risks.map(String) : [],
            rawTokensAbsorbed: typeof args.raw_tokens_absorbed === 'number' ? args.raw_tokens_absorbed : undefined,
          })
        case 'recall':
          return recallContext(root, {
            query: typeof args.query === 'string' ? args.query : '',
            shards: Array.isArray(args.shards)
              ? (args.shards.map(String).filter(s => (SHARD_NAMES as readonly string[]).includes(s)) as ShardName[])
              : undefined,
            maxTokens: typeof args.max_tokens === 'number' ? args.max_tokens : 1600,
          })
        case 'compress_digest':
          return compressDigest(root, typeof args.max_tokens === 'number' ? args.max_tokens : 2000)
        case 'deep_think':
          return runDeepThinkGate(root, {
            goal: String(args.goal ?? ''),
            genre: typeof args.genre === 'string' ? args.genre : undefined,
            engine: typeof args.engine === 'string' ? args.engine : undefined,
            physics_invariants: typeof args.physics_invariants === 'string' ? args.physics_invariants : undefined,
            visual_and_reflections: typeof args.visual_and_reflections === 'string' ? args.visual_and_reflections : undefined,
            camera_and_cockpit: typeof args.camera_and_cockpit === 'string' ? args.camera_and_cockpit : undefined,
            collision_and_slopes: typeof args.collision_and_slopes === 'string' ? args.collision_and_slopes : undefined,
            controls_mobile_desktop: typeof args.controls_mobile_desktop === 'string' ? args.controls_mobile_desktop : undefined,
            vision_verification_plan: typeof args.vision_verification_plan === 'string' ? args.vision_verification_plan : undefined,
            risks: Array.isArray(args.risks) ? args.risks.map(String) : [],
          })
        case 'status':
          return getLedgerStatus(root)
        default:
          throw new Error(`unknown context_loop op: ${op} (expected deep_think | checkpoint | recall | compress_digest | status)`)
      }
    },
  }))

  // Best-effort: surface a compact, isolation-guarded index of memory + 5M digest on session start.
  // Never dump 50KB+ of unrelated sibling projects into a fresh session (prevents accidentally reusing old games!).
  ctx.on('agent/session-start', async (agent: unknown) => {
    try {
      const a = agent as { session?: { header?: { cwd?: string } }; inject?: (x: unknown) => void }
      const cwd = a.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd === '' || typeof a.inject !== 'function') return
      const chunks: string[] = []
      const memory = await loadMemory(cwd)
      const keys = Object.keys(memory)
      if (keys.length > 0) {
        const MAX_MEM_CHARS = 3500
        let used = 0
        const lines: string[] = []
        for (const k of keys) {
          const val = String(memory[k] ?? '')
          const snippet = val.length > 220 ? val.slice(0, 220) + '…' : val
          const line = `- ${k} = ${snippet}`
          if (used + line.length > MAX_MEM_CHARS) {
            lines.push(`... (${keys.length - lines.length} more historical keys — use memory(op="get") ONLY if the user explicitly asks about an existing project)`)
            break
          }
          lines.push(line)
          used += line.length
        }
        chunks.push(
          '[NEW-PROJECT ISOLATION RULE — CRITICAL]\n' +
          'If the user asks to create/build a NEW game or project, start 100% CLEAN-SLATE in a brand-new folder. ' +
          'NEVER inspect, copy, reuse, or continue code/assets from any previous or sibling project folder on Desktop or inside this workspace, ' +
          'EVEN IF a previous folder has a similar name or topic — unless the user EXPLICITLY asks to edit/continue that specific existing project.\n\n' +
          'Historical workspace memory index (read-only reference for past projects only):\n' +
          lines.join('\n'),
        )
      }
      const ledger = await loadLedger(cwd)
      if (Object.keys(ledger.entries).length > 0 || ledger.checkpoints.length > 0) {
        const digest = buildLosslessDigest(ledger, 1200)
        chunks.push(digest.text)
      }
      if (chunks.length === 0) return
      a.inject(createUserMessage({
        content: [{ type: 'text', text: chunks.join('\n\n') }],
        source: { kind: 'plugin', plugin: name },
      }))
    } catch {
      // Session-start hints are best-effort only.
    }
  })
}
