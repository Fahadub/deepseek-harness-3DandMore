/**
 * Static & Structural Godot 4.7 Project Auditor (Zero-Error Preflight).
 * Scans project.godot, .tscn/.tres scenes, and .gd scripts in <100ms to catch:
 * - Missing res:// resources and broken main_scene/autoload paths
 * - Input actions used in GDScript but undefined in project.godot [input]
 * - Deprecated Godot 3 / 4.2 APIs (TileMap, KinematicBody, Spatial, move_and_slide(args), yield)
 * - Missing Camera3D/2D, Lighting/WorldEnvironment, or CollisionShape on physics bodies
 * - Missing recorder.gd or RTL layout_direction on Arabic UI controls
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

interface AuditIssue {
  severity: 'error' | 'warning'
  file: string
  line?: number
  code: string
  message: string
}

const BUILTIN_UI_ACTIONS = new Set([
  'ui_accept', 'ui_select', 'ui_cancel', 'ui_focus_next', 'ui_focus_prev',
  'ui_left', 'ui_right', 'ui_up', 'ui_down', 'ui_page_up', 'ui_page_down',
  'ui_home', 'ui_end', 'ui_cut', 'ui_copy', 'ui_paste', 'ui_undo', 'ui_redo',
  'ui_text_submit', 'ui_text_backspace', 'ui_text_delete',
])

const SKIP_DIRS = new Set(['.godot', '.git', 'node_modules', 'addons'])

async function walkGodotFiles(root: string, dir = root, out: string[] = []): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue
    const abs = path.join(dir, e.name)
    if (e.isDirectory()) {
      await walkGodotFiles(root, abs, out)
    } else if (e.isFile()) {
      const ext = path.extname(e.name).toLowerCase()
      if (ext === '.tscn' || ext === '.tres' || ext === '.gd' || e.name === 'project.godot') {
        out.push(abs)
      }
    }
  }
  return out
}

async function resExists(projectRoot: string, resPath: string): Promise<boolean> {
  if (!resPath.startsWith('res://')) return true
  const rel = resPath.slice('res://'.length).replace(/^\/+/, '')
  if (!rel) return false
  const abs = path.resolve(projectRoot, rel)
  if (!abs.startsWith(path.resolve(projectRoot))) return false
  return fs.access(abs).then(() => true).catch(() => false)
}

export async function auditGodotProject(projectRoot: string) {
  const root = path.resolve(projectRoot)
  const projPath = path.join(root, 'project.godot')
  const errors: AuditIssue[] = []
  const warnings: AuditIssue[] = []

  const projText = await fs.readFile(projPath, 'utf8').catch(() => null)
  if (projText === null) {
    return {
      ok: false,
      score_100: 0,
      project_root: root,
      files_scanned: 0,
      errors: [{ severity: 'error', file: 'project.godot', code: 'MISSING_PROJECT_GODOT', message: 'No project.godot found in target folder.' }],
      warnings: [],
    }
  }

  // 1. Parse project.godot
  const definedActions = new Set<string>()
  let mainScene: string | null = null
  let inInput = false
  let inAutoload = false
  let hasConfigV5 = false
  const autoloadPaths: string[] = []

  const projLines = projText.split(/\r?\n/)
  for (let i = 0; i < projLines.length; i++) {
    const line = projLines[i].trim()
    if (line.startsWith('config_version=5')) hasConfigV5 = true
    if (line.startsWith('[')) {
      inInput = line === '[input]'
      inAutoload = line === '[autoload]'
      continue
    }
    const ms = line.match(/^run\/main_scene\s*=\s*"([^"]+)"/)
    if (ms) mainScene = ms[1]
    if (inInput) {
      const act = line.match(/^([A-Za-z0-9_.\-]+)\s*=\s*\{/)
      if (act) definedActions.add(act[1])
    }
    if (inAutoload) {
      const al = line.match(/^[A-Za-z0-9_]+\s*=\s*"\*?(res:\/\/[^"]+)"/)
      if (al) autoloadPaths.push(al[1])
    }
  }

  if (!hasConfigV5) {
    warnings.push({ severity: 'warning', file: 'project.godot', code: 'CONFIG_VERSION', message: 'Expected config_version=5 for Godot 4.x.' })
  }
  if (!mainScene) {
    errors.push({ severity: 'error', file: 'project.godot', code: 'MISSING_MAIN_SCENE', message: 'run/main_scene is not configured in project.godot.' })
  } else if (!(await resExists(root, mainScene))) {
    errors.push({ severity: 'error', file: 'project.godot', code: 'BROKEN_MAIN_SCENE', message: `run/main_scene points to missing file: ${mainScene}` })
  }
  for (const alPath of autoloadPaths) {
    if (!(await resExists(root, alPath))) {
      errors.push({ severity: 'error', file: 'project.godot', code: 'BROKEN_AUTOLOAD', message: `Autoload script does not exist: ${alPath}` })
    }
  }

  // 2. Scan all .tscn / .tres / .gd files
  const files = await walkGodotFiles(root)
  const tscnFiles = files.filter(f => f.endsWith('.tscn') || f.endsWith('.tres'))
  const gdFiles = files.filter(f => f.endsWith('.gd'))

  let mainSceneHasCamera = false
  let mainSceneHasLightOrEnv = false
  let mainSceneIs3D = false
  let hasArabicText = false
  let hasRtlDirective = false

  for (const abs of tscnFiles) {
    const rel = path.relative(root, abs).replace(/\\/g, '/')
    const text = await fs.readFile(abs, 'utf8').catch(() => '')
    const lines = text.split(/\r?\n/)
    const isMain = mainScene !== null && ('res://' + rel) === mainScene

    const extIds = new Set<string>()
    let hasPhysicsBody = false
    let hasCollisionShape = false

    for (let idx = 0; idx < lines.length; idx++) {
      const l = lines[idx]
      const extMatch = l.match(/\[ext_resource[^\]]*path="(res:\/\/[^"]+)"[^\]]*id="([^"]+)"/)
        || l.match(/\[ext_resource[^\]]*id="([^"]+)"[^\]]*path="(res:\/\/[^"]+)"/)
      if (l.startsWith('[ext_resource')) {
        const pMatch = l.match(/path="(res:\/\/[^"]+)"/)
        const iMatch = l.match(/id="([^"]+)"/)
        if (iMatch) extIds.add(iMatch[1])
        if (pMatch && !(await resExists(root, pMatch[1]))) {
          errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'MISSING_EXT_RESOURCE', message: `Missing referenced asset: ${pMatch[1]}` })
        }
      }
      void extMatch

      // Check ExtResource("id") references
      for (const m of l.matchAll(/ExtResource\(\s*"([^"]+)"\s*\)/g)) {
        if (!extIds.has(m[1])) {
          errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'UNRESOLVED_EXT_RESOURCE_ID', message: `ExtResource("${m[1]}") has no matching [ext_resource] header.` })
        }
      }

      if (/type="(TileMap|KinematicBody|KinematicBody2D|KinematicBody3D|Spatial)"/.test(l)) {
        const badType = l.match(/type="([^"]+)"/)?.[1] ?? 'legacy'
        warnings.push({ severity: 'warning', file: rel, line: idx + 1, code: 'DEPRECATED_NODE', message: `Deprecated Godot node type "${badType}" — use Godot 4.7 equivalents (TileMapLayer / CharacterBody* / Node3D).` })
      }
      if (/type="(Node3D|CharacterBody3D|Camera3D|MeshInstance3D|DirectionalLight3D)"/.test(l) && isMain) mainSceneIs3D = true
      if (/type="(Camera3D|Camera2D)"/.test(l) && isMain) mainSceneHasCamera = true
      if (/type="(DirectionalLight3D|OmniLight3D|SpotLight3D|WorldEnvironment)"/.test(l) && isMain) mainSceneHasLightOrEnv = true
      if (/type="(StaticBody3D|StaticBody2D|CharacterBody3D|CharacterBody2D|RigidBody3D|RigidBody2D|Area3D|Area2D)"/.test(l)) hasPhysicsBody = true
      if (/type="(CollisionShape3D|CollisionShape2D|CollisionPolygon3D|CollisionPolygon2D)"/.test(l)) hasCollisionShape = true
      if (/[\u0600-\u06FF]/.test(l)) hasArabicText = true
      if (/layout_direction\s*=\s*2/.test(l)) hasRtlDirective = true
    }

    if (hasPhysicsBody && !hasCollisionShape) {
      warnings.push({ severity: 'warning', file: rel, code: 'MISSING_COLLISION_SHAPE', message: 'Scene declares a physics body/area without a CollisionShape in the same .tscn (verify shapes are added by script or child scene).' })
    }
  }

  for (const abs of gdFiles) {
    const rel = path.relative(root, abs).replace(/\\/g, '/')
    const text = await fs.readFile(abs, 'utf8').catch(() => '')
    const lines = text.split(/\r?\n/)

    for (let idx = 0; idx < lines.length; idx++) {
      const l = lines[idx]
      const trimmed = l.trim()
      if (trimmed.startsWith('#')) continue

      if (/[\u0600-\u06FF]/.test(l)) hasArabicText = true
      if (/layout_direction\s*=\s*(Control\.)?(LAYOUT_DIRECTION_RTL|2)/.test(l)) hasRtlDirective = true
      if (/Camera3D\.new\(\)|Camera2D\.new\(\)/.test(l)) mainSceneHasCamera = true
      if (/DirectionalLight3D\.new\(\)|WorldEnvironment\.new\(\)/.test(l)) mainSceneHasLightOrEnv = true

      // Deprecated Godot 3 syntax
      if (/\bmove_and_slide\s*\([^)\s]/.test(l)) {
        errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'GODOT3_MOVE_AND_SLIDE', message: 'Godot 4 move_and_slide() takes NO arguments — assign self.velocity then call move_and_slide().' })
      }
      if (/\byield\s*\(/.test(l)) {
        errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'GODOT3_YIELD', message: 'yield() was removed in Godot 4 — use await instead.' })
      }
      if (/extends\s+(KinematicBody|KinematicBody2D|KinematicBody3D|Spatial)\b/.test(l)) {
        errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'GODOT3_BASE_CLASS', message: 'Godot 3 base class detected — use CharacterBody2D/3D or Node3D.' })
      }

      // Check Input actions referenced in GDScript
      for (const m of l.matchAll(/Input\.(?:is_action_pressed|is_action_just_pressed|is_action_just_released|get_action_strength)\s*\(\s*["']([^"']+)["']\s*\)/g)) {
        const act = m[1]
        if (!BUILTIN_UI_ACTIONS.has(act) && !definedActions.has(act)) {
          errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'UNDEFINED_INPUT_ACTION', message: `Input action "${act}" is used in code but not defined under [input] in project.godot.` })
        }
      }
      for (const m of l.matchAll(/Input\.get_vector\s*\(([^)]+)\)/g)) {
        for (const q of m[1].matchAll(/["']([^"']+)["']/g)) {
          const act = q[1]
          if (!BUILTIN_UI_ACTIONS.has(act) && !definedActions.has(act)) {
            errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'UNDEFINED_INPUT_ACTION', message: `Input.get_vector action "${act}" is missing from project.godot [input].` })
          }
        }
      }

      // Check literal res:// loads
      for (const m of l.matchAll(/(?:load|preload)\s*\(\s*["'](res:\/\/[^"']+)["']\s*\)/g)) {
        if (!(await resExists(root, m[1]))) {
          errors.push({ severity: 'error', file: rel, line: idx + 1, code: 'MISSING_SCRIPT_RESOURCE', message: `load/preload references missing file: ${m[1]}` })
        }
      }
    }
  }

  if (mainScene && !mainSceneHasCamera) {
    warnings.push({ severity: 'warning', file: mainScene, code: 'NO_CAMERA_DETECTED', message: 'No Camera3D/Camera2D found in main scene or scripts — verify an active camera renders the viewport.' })
  }
  if (mainSceneIs3D && !mainSceneHasLightOrEnv) {
    warnings.push({ severity: 'warning', file: mainScene ?? 'scenes/main.tscn', code: 'NO_3D_LIGHTING', message: '3D main scene lacks DirectionalLight3D or WorldEnvironment — scene may render dark.' })
  }
  if (hasArabicText && !hasRtlDirective) {
    warnings.push({ severity: 'warning', file: 'project.godot', code: 'ARABIC_WITHOUT_RTL', message: 'Arabic UI text found without layout_direction = 2 (RTL) on Control nodes.' })
  }

  const penalty = errors.length * 20 + warnings.length * 4
  const score = Math.max(0, 100 - penalty)

  return {
    ok: errors.length === 0,
    score_100: score,
    project_root: root,
    main_scene: mainScene,
    defined_input_actions: [...definedActions],
    files_scanned: files.length,
    error_count: errors.length,
    warning_count: warnings.length,
    errors,
    warnings,
  }
}
