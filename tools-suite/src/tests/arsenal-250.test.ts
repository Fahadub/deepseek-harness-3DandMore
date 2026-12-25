/**
 * arsenal-250.test.ts — Exhaustive verification of the 250-Tool Built-In Arsenal:
 *   - 55 core tools + 156 advanced 3D tools (80%) + 39 advanced 2D tools (20%) = 250 exact
 *   - Executes EVERY SINGLE ONE of the 195 new tools against a real workspace
 *   - Validates binary headers (GLB 2.0, PNG, RIFF WAV, SVG, .cube LUT, Godot .tscn, JSON)
 *   - Verifies atomic pipeline chaining & API-safe 13-workbench registration (<128 cap)
 */
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  ALL_250_CATALOG, ARSENAL_195_TOOLS, ARSENAL_DOMAINS, ARSENAL_STATS, CORE_55_CATALOG,
  runArsenalTool, runArsenalChain, searchArsenalCatalog,
} from '../lib/arsenal-registry.ts'
import * as arsenalPlugin from '../tool-arsenal.ts'

test('arsenal catalog has exact 250 unique tools with 80% 3D / 20% 2D additions & trilingual metadata', () => {
  assert.equal(CORE_55_CATALOG.length, 55)
  assert.equal(ARSENAL_195_TOOLS.length, 195)
  assert.equal(ALL_250_CATALOG.length, 250)
  assert.equal(ARSENAL_STATS.total, 250)
  assert.equal(ARSENAL_STATS.added3d, 156, '80% of 195 = 156 3D tools')
  assert.equal(ARSENAL_STATS.added2d, 39, '20% of 195 = 39 2D tools')
  assert.equal(ARSENAL_STATS.added3dPercent, 80)
  assert.equal(ARSENAL_STATS.added2dPercent, 20)
  assert.equal(ARSENAL_DOMAINS.length, 12)

  const ids = ALL_250_CATALOG.map(t => t.id)
  assert.equal(new Set(ids).size, 250, 'all 250 tool IDs must be globally unique')

  for (const item of ALL_250_CATALOG) {
    assert.ok(item.titleEn.length > 2, `missing EN title for ${item.id}`)
    assert.ok(item.titleAr.length > 2, `missing AR title for ${item.id}`)
    assert.ok(item.titleZh.length > 1, `missing ZH title for ${item.id}`)
    assert.ok(item.summaryEn.length > 10, `missing EN summary for ${item.id}`)
    assert.ok(item.summaryAr.length > 10, `missing AR summary for ${item.id}`)
    assert.ok(item.summaryZh.length > 5, `missing ZH summary for ${item.id}`)
  }

  assert.ok(searchArsenalCatalog({ query: 'gerstner' }).some(t => t.id === 'shader_water_gerstner'))
  assert.ok(searchArsenalCatalog({ query: 'wang', dimension: '2d' }).some(t => t.id === 'tilemap_autotile_wang'))
  assert.ok(searchArsenalCatalog({ query: 'تعرية' }).some(t => t.id === 'terrain_hydraulic_erode'))
})

test('tool-arsenal plugin registers 13 API-safe workbenches covering all 195 new tool IDs', () => {
  const registered: any[] = []
  const ctx = {
    tools: { register: (def: any) => { registered.push(def); return () => {} } },
    effect: (fn: () => any) => { fn() },
  }
  arsenalPlugin.apply(ctx as any)
  assert.equal(registered.length, 13, '1 master studio_toolbox + 12 domain workbenches')
  const enumIds = new Set<string>()
  for (const r of registered) {
    if (r.name === 'studio_toolbox') continue
    const list: string[] = r.parameters?.properties?.tool?.enum ?? []
    assert.ok(list.length >= 14, `${r.name} must expose its tool enum`)
    for (const id of list) enumIds.add(id)
  }
  assert.equal(enumIds.size, 195, 'all 195 new tools must be exposed across the 12 domain workbenches')
})

test('every single one of all 195 new 3D (156) and 2D (39) tools executes cleanly and produces valid artifacts', async () => {
  const ws = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-arsenal-250-'))
  try {
    // Seed one sample shader so shader_validator_cross has a real file to validate
    await fs.writeFile(path.join(ws, 'sample.glsl'), 'void main() { gl_FragColor = vec4(1.0); }\n', 'utf8')
    let glbChecked = 0, pngChecked = 0, wavChecked = 0, svgChecked = 0, cubeChecked = 0, tscnChecked = 0, jsonChecked = 0

    for (const tool of ARSENAL_195_TOOLS) {
      const params: Record<string, unknown> = tool.id === 'shader_validator_cross' ? { file_path: 'sample.glsl' } : {}
      // Keep imaging runs fast in full-sweep test while still exercising full NumPy/PIL code paths
      if (tool.backend === 'python_imaging') {
        params.size = 64
        params.width = 64
        params.height = 64
        params.cell_size = 32
        params.tile_size = 32
        params.droplets = 250
      }
      const res = await runArsenalTool(tool.id, params, { workspaceRoot: ws, blenderExe: null })
      assert.equal(res.ok, true, `Tool ${tool.id} failed: ${res.error || res.summary}`)
      assert.equal(res.tool, tool.id)
      assert.equal(res.domain, tool.domain)

      for (const rel of res.files ?? []) {
        const abs = path.join(ws, rel)
        const buf = await fs.readFile(abs)
        assert.ok(buf.length > 0, `Empty artifact ${rel} from ${tool.id}`)
        const lower = rel.toLowerCase()
        if (lower.endsWith('.glb')) {
          assert.equal(buf.readUInt32LE(0), 0x46546c67, `Invalid GLB magic from ${tool.id}`)
          assert.equal(buf.readUInt32LE(4), 2, `Invalid GLB v2 header from ${tool.id}`)
          glbChecked++
        } else if (lower.endsWith('.png')) {
          assert.equal(buf[0], 0x89, `Invalid PNG header from ${tool.id}`)
          assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG')
          pngChecked++
        } else if (lower.endsWith('.wav')) {
          assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Invalid WAV RIFF from ${tool.id}`)
          assert.equal(buf.subarray(8, 12).toString('ascii'), 'WAVE')
          wavChecked++
        } else if (lower.endsWith('.svg')) {
          assert.ok(buf.toString('utf8').includes('<svg'), `Invalid SVG from ${tool.id}`)
          svgChecked++
        } else if (lower.endsWith('.cube')) {
          assert.ok(buf.toString('utf8').includes('LUT_3D_SIZE'), `Invalid .cube LUT from ${tool.id}`)
          cubeChecked++
        } else if (lower.endsWith('.tscn')) {
          assert.ok(buf.toString('utf8').includes('[gd_scene format=3]'), `Invalid Godot .tscn from ${tool.id}`)
          tscnChecked++
        } else if (lower.endsWith('.json')) {
          JSON.parse(buf.toString('utf8'))
          jsonChecked++
        }
      }
    }

    assert.ok(glbChecked >= 20, `Expected >=20 real GLB 2.0 files verified, got ${glbChecked}`)
    assert.ok(pngChecked >= 25, `Expected >=25 real PNG images verified, got ${pngChecked}`)
    assert.ok(wavChecked >= 4, `Expected >=4 real WAV audio files verified, got ${wavChecked}`)
    assert.ok(svgChecked >= 1, `Expected >=1 SVG verified, got ${svgChecked}`)
    assert.ok(cubeChecked >= 1, `Expected >=1 3D .cube LUT verified, got ${cubeChecked}`)
    assert.ok(tscnChecked >= 1, `Expected >=1 Godot .tscn verified, got ${tscnChecked}`)
    assert.ok(jsonChecked >= 15, `Expected >=15 JSON manifests verified, got ${jsonChecked}`)
    console.log(`ALL 195 ARSENAL TOOLS EXECUTED 100% PASS (GLB=${glbChecked}, PNG=${pngChecked}, WAV=${wavChecked}, SVG=${svgChecked}, LUT=${cubeChecked}, TSCN=${tscnChecked}, JSON=${jsonChecked})`)
  } finally {
    await fs.rm(ws, { recursive: true, force: true }).catch(() => {})
  }
})

test('studio_toolbox atomic pipeline chain runs multi-domain 3D + 2D steps in one call', async () => {
  const ws = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-arsenal-chain-'))
  try {
    const chain = await runArsenalChain([
      { tool: 'terrain_heightmap_gen', params: { size: 64, mode: 'ridged', out_png: 'world/hm.png' } },
      { tool: 'terrain_hydraulic_erode', params: { input_png: 'world/hm.png', size: 64, droplets: 200, out_png: 'world/eroded.png' } },
      { tool: 'mesh_bridge_arch_gen', params: { span: 16, width: 4, out_glb: 'world/bridge.glb' } },
      { tool: 'audio_foley_surface_pack', params: { surface: 'stone', out_wav: 'audio/step.wav' } },
      { tool: 'tilemap_autotile_wang', params: { mode: '16', tile_size: 32, out_png: 'ui/wang.png' } },
      { tool: 'sprite_normal_map_2d', params: { input_png: 'ui/wang.png', out_png: 'ui/wang_normal.png' } },
    ], { workspaceRoot: ws, blenderExe: null })
    assert.equal(chain.ok, true)
    assert.equal(chain.completed, 6)
    assert.equal(chain.total, 6)
    assert.ok(chain.files.includes('world/bridge.glb'))
    assert.ok(chain.files.includes('ui/wang_normal.png'))
  } finally {
    await fs.rm(ws, { recursive: true, force: true }).catch(() => {})
  }
})
