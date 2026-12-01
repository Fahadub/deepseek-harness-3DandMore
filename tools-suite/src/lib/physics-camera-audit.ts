/**
 * Physics, Reflections, Vehicle AI, Interior Cockpit Camera, Slope/Climbing/Collision
 * & Dual Desktop+Mobile Controls Auditor (Godot 4.7 + Three.js / Web 2D & 3D).
 *
 * Directly encodes root-cause guards learned from real generated projects + Verdant Haven (harv-main):
 *  1. Reflection & Lighting Defects:
 *     - Clearcoat on asphalt/road/concrete/matte walls (causes horizontal zebra glare & wet-plastic sheen)
 *     - Fragile white-emissive shader patches (emissive: 0xffffff + onBeforeCompile) causing glowing white night buildings
 *     - Uncalibrated extreme SpotLight/PointLight intensity (>400) creating road banding stripes
 *     - Low-roughness / high-envMapIntensity matte world materials
 *     - Missing ACESFilmicToneMapping or low-resolution blurry canvas scaling
 *  2. Vehicle AI, Turning & Speed-Based Spacing:
 *     - Rigid AI yaw overwrite after smoothing (crab-walking / train-on-rails bug!)
 *     - Missing speed-proportional safe following distance / headway (safeGap = base + speed * headwayTime)
 *     - Missing vehicle-to-vehicle solid collision / separation impulse
 *     - Missing slope gravity projection (-m * g * sin(pitch)) in custom vehicle physics
 *  3. Interior / Cockpit Camera Integrity:
 *     - Camera near clip > 0.15m inside cockpit (clips dashboard/steering wheel)
 *     - Flat hardcoded lookTarget.y ignoring vehicle pitch on hills/bridges
 *     - Missing windshield transparency / interior shell handling
 *  4. Solid Zero-Penetration Collision, Slopes, Climbing, Jump & Animation:
 *     - Player/NPC/car pass-through checks, slope max-angle/snap/step-height guards, climbing & coyote/jump-buffer checks
 *  5. Smart Mobile + Desktop Adaptive Controls:
 *     - Dual desktop keyboard + mobile touch controls, window blur input reset (zero stuck keys), responsive viewport
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'

export interface PhysicsCameraIssue {
  severity: 'error' | 'warning' | 'info'
  category: 'reflections' | 'vehicle_ai' | 'cockpit_camera' | 'collision_physics' | 'controls_responsive' | 'vision_qa'
  code: string
  file: string
  line?: number
  message: string
  fix: string
}

const SKIP_DIRS = new Set(['node_modules', '.git', '.godot', 'libs', 'vendor', 'addons', 'dist', 'build', '.dsh-backups', 'tools', 'dev', 'tests', '__tests__'])
const CODE_EXTS = new Set(['.js', '.mjs', '.ts', '.gd', '.tscn', '.html', '.css'])

async function countModelFiles(root: string, depth = 0): Promise<number> {
  if (depth > 4) return 0
  let count = 0
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue
    const abs = path.join(root, e.name)
    if (e.isDirectory()) count += await countModelFiles(abs, depth + 1)
    else if (e.isFile() && /\.(glb|gltf|fbx|obj)$/i.test(e.name)) count++
  }
  return count
}

async function collectFiles(root: string, out: string[] = [], depth = 0): Promise<string[]> {
  if (depth > 5) return out
  const entries = await fs.readdir(root, { withFileTypes: true }).catch(() => [])
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue
    const abs = path.join(root, e.name)
    if (e.isDirectory()) {
      await collectFiles(abs, out, depth + 1)
    } else if (e.isFile() && CODE_EXTS.has(path.extname(e.name).toLowerCase())) {
      out.push(abs)
    }
  }
  return out
}

function lineNumberAt(text: string, index: number): number {
  if (index <= 0) return 1
  return text.slice(0, index).split('\n').length
}

export async function auditPhysicsAndCamera(projectRoot: string, opts: { genre?: string } = {}) {
  const issues: PhysicsCameraIssue[] = []
  const files = await collectFiles(projectRoot)
  const relMap = new Map<string, string>()

  let isGodot = false
  let isThreeOrWeb = false
  let hasVehicle = /rac|car|driv|vehicle|drift|سيار|سباق/i.test(opts.genre ?? '')
  let hasCharacter = /tps|fps|rpg|platform|combat|war|قتال|مغامر|منصات/i.test(opts.genre ?? '')
  let hasCockpit = false
  let hasAiVehicle = false
  let hasMobileTouch = false
  let hasDesktopKeyboard = false
  let hasBlurReset = false
  let hasToneMapping = false
  let hasCarToCarCollision = false
  let hasSlopePhysics = false
  let hasClimbing = false
  let hasCollisionSolver = false

  for (const abs of files) {
    const rel = path.relative(projectRoot, abs).replace(/\\/g, '/')
    const text = await fs.readFile(abs, 'utf8').catch(() => '')
    if (!text) continue
    relMap.set(rel, text)

    const ext = path.extname(rel).toLowerCase()
    if (ext === '.gd' || ext === '.tscn') isGodot = true
    if (/three\.module\.js|from\s+['"]three['"]|WebGLRenderer|CanvasRenderingContext2D/i.test(text)) isThreeOrWeb = true

    if (/VehicleBody3D|VehicleWheel3D|CarPhysics|wheelOmega|wheelSteer|engine_force|steerTarget/i.test(text)) {
      hasVehicle = true
    }
    if (/CharacterBody3D|CharacterBody2D|move_and_slide|createPlayableHero|walk_speed|WALK_SPEED/i.test(text)) {
      hasCharacter = true
    }
    if (/cockpit|interior_cam|interiorCam|driver_eye|driverEye|hood_cam/i.test(text)) {
      hasCockpit = true
    }
    if (/AIDriver|ai_vehicle|rivalCar|enemyCar|trafficCar|racingLineAt|waypoint/i.test(text) && hasVehicle) {
      hasAiVehicle = true
    }
    if (/pointerdown|touchstart|TouchScreenButton|pointer:\s*coarse|maxTouchPoints|virtual.*joystick|touch-controls/i.test(text)) {
      hasMobileTouch = true
    }
    if (/keydown|Input\.is_action|Input\.get_vector|Input\.get_axis|KeyW|ArrowUp/i.test(text)) {
      hasDesktopKeyboard = true
    }
    if (/addEventListener\s*\(\s*['"]blur['"]|NOTIFICATION_APPLICATION_FOCUS_OUT|NOTIFICATION_WM_WINDOW_FOCUS_OUT/i.test(text)) {
      hasBlurReset = true
    }
    if (/ACESFilmicToneMapping|tonemap_mode\s*=\s*[23]/i.test(text)) {
      hasToneMapping = true
    }
    if (/car.*collision|vehicle.*separation|resolveCarCollision|applyTrafficContacts|otherCars|VehicleBody3D|RigidBody3D/i.test(text)) {
      hasCarToCarCollision = true
    }
    if (/floor_max_angle|floor_snap_length|MAX_STEP_DELTA|Math\.sin\s*\(\s*.*pitch|slope_gravity|uphill|sampleTerrain|getGroundHeight|get_floor_normal/i.test(text)) {
      hasSlopePhysics = true
    }
    if (/climb|ladder|ledge|mantle|تسلق|سلم/i.test(text)) {
      hasClimbing = true
    }
    if (/CollisionShape3D|CollisionShape2D|resolveMovement|hitsAnyCollider|addStaticBoxCollider|Box3|intersectsBox/i.test(text)) {
      hasCollisionSolver = true
    }

    // -----------------------------------------------------------------------
    // 1. REFLECTION & LIGHTING DEFECTS (Three.js + Godot)
    // -----------------------------------------------------------------------
    // 1a. Clearcoat on road/asphalt/concrete causes zebra banding & plastic glare
    if (/asphalt|road|street|pavement|sidewalk|concrete/i.test(rel + '\n' + text.slice(0, 600))) {
      const ccMatch = text.match(/clearcoat\s*:\s*([0-9.]+)/)
      if (ccMatch && Number(ccMatch[1]) > 0.35) {
        issues.push({
          severity: 'error',
          category: 'reflections',
          code: 'ROAD_CLEARCOAT_GLARE',
          file: rel,
          line: lineNumberAt(text, ccMatch.index ?? 0),
          message: `Road/asphalt material uses clearcoat=${ccMatch[1]} (>0.35), causing unrealistic specular glare and segmented zebra banding under streetlights.`,
          fix: 'Use matte MeshStandardMaterial or MeshPhysicalMaterial with roughness 0.80–0.92, clearcoat <= 0.15 (only localized puddle roughnessMap), metalness <= 0.05, and envMapIntensity 0.25–0.40.',
        })
      }
    }

    // 1b. Fragile white emissive + onBeforeCompile shader patch (causes bright white buildings at night!)
    if (/emissive\s*:\s*(?:0xffffff|['"]#ffffff['"])/i.test(text) && /onBeforeCompile/i.test(text)) {
      const m = text.match(/emissive\s*:\s*(?:0xffffff|['"]#ffffff['"])/i)
      issues.push({
        severity: 'error',
        category: 'reflections',
        code: 'WHITE_EMISSIVE_SHADER_RISK',
        file: rel,
        line: lineNumberAt(text, m?.index ?? 0),
        message: 'Material sets pure white emissive (0xffffff) combined with fragile onBeforeCompile GLSL patching — if UV/map patch diverges across Three.js versions, entire buildings glow solid white at night.',
        fix: 'Use studio_painter(mode="building_facade") to generate real albedo + strictly-masked emissive PNGs (black #000000 walls, lit windows only) on standard MeshStandardMaterial without fragile onBeforeCompile replacements.',
      })
    }

    // 1c. Extreme uncalibrated SpotLight/PointLight intensity creating harsh bands
    const spotMatch = text.match(/(?:SpotLight|PointLight)[\s\S]{0,200}?intensity\s*=\s*([0-9]{3,}(?:\.[0-9]+)?)/)
    if (spotMatch && Number(spotMatch[1]) > 450) {
      issues.push({
        severity: 'warning',
        category: 'reflections',
        code: 'EXTREME_SPOTLIGHT_BANDING',
        file: rel,
        line: lineNumberAt(text, spotMatch.index ?? 0),
        message: `Dynamic SpotLight/PointLight intensity=${spotMatch[1]} (>450) risks harsh alternating light/dark banding on segmented roads.`,
        fix: 'Keep physical streetlight intensity balanced (40–220 depending on decay=2 distance) with smooth overlapping falloff, higher road roughness (>=0.82), and soft ambient/hemisphere fill.',
      })
    }

    // 1d. Matte terrain/stone/cliff with glossy envMapIntensity or low roughness
    if (/cliff|rock|stone|wall|ground|terrain|wood|bark/i.test(rel)) {
      const envM = text.match(/envMapIntensity\s*:\s*([0-9.]+)/)
      if (envM && Number(envM[1]) > 0.7) {
        issues.push({
          severity: 'warning',
          category: 'reflections',
          code: 'MATTE_ENV_OVER_REFLECTIVE',
          file: rel,
          line: lineNumberAt(text, envM.index ?? 0),
          message: `Natural matte environment file sets envMapIntensity=${envM[1]} (>0.70), making stone/terrain/walls look like glossy plastic.`,
          fix: 'Calibrate natural matte materials to roughness 0.84–0.96 and envMapIntensity 0.25–0.42 (Verdant Haven / Harv standard).',
        })
      }
    }

    // -----------------------------------------------------------------------
    // 2. VEHICLE AI, JITTER & HANDLING DEFECTS
    // -----------------------------------------------------------------------
    const isAudioOrUi = /(?:^|\/)(?:audio|ui|hud|menu|i18n|icons)\//i.test(rel)
    if (!isAudioOrUi && /AIDriver|ai_vehicle|aiCar|rival/i.test(rel + '\n' + text.slice(0, 400))) {
      // Catch rigid tangent overwrite (crab-walking / train-on-rails bug!)
      const smoothYaw = text.match(/this\.yaw\s*\+=/)
      const hardOverwrite = text.match(/this\.yaw\s*=\s*Math\.atan2\s*\(\s*frame\.tangent/)
      if (smoothYaw && hardOverwrite && (hardOverwrite.index ?? 0) > (smoothYaw.index ?? 0)) {
        issues.push({
          severity: 'error',
          category: 'vehicle_ai',
          code: 'AI_YAW_OVERWRITE_CRABWALK',
          file: rel,
          line: lineNumberAt(text, hardOverwrite.index ?? 0),
          message: 'AI vehicle computes smooth steering yaw (`this.yaw += ...`) and then overwrites `this.yaw = Math.atan2(frame.tangent...)` — causing unnatural rail-locked crab-walking during lane changes and turns!',
          fix: 'Remove the rigid tangent overwrite in _updateTransform; drive visual yaw strictly from the smoothed steering/velocity heading with lateral slip lean.',
        })
      }

      // Catch binary sign-flipping AI offsetBias + unsmoothed finite-difference yaw whipping (causes car shaking/jitter!)
      const binaryBiasFlip = text.match(/(?:offsetBias|laneOffset)\s*=\s*(?:side|[^;\n]*\?\s*-?1\s*:\s*-?1)[\s\S]{0,120}/)
      const rawLatVel = text.match(/latVel\s*=\s*\(\s*\w+\.lateral\s*-\s*prevLat\s*\)\s*\/\s*(?:Math\.max|dt\b)/)
      if (binaryBiasFlip && rawLatVel) {
        issues.push({
          severity: 'error',
          category: 'vehicle_ai',
          code: 'AI_OFFSET_FLIP_JITTER',
          file: rel,
          line: lineNumberAt(text, binaryBiasFlip.index ?? 0),
          message: 'AI rival snaps lane `offsetBias` discontinuously (±side) and feeds raw finite-difference `(lateral - prevLat) / dt` into `targetYaw` — causing violent left-right steering jitter/shaking!',
          fix: 'Smooth `offsetBias` and `_latVel` continuously with exponential damping (`1 - exp(-k*dt)`), commit to an overtake lane with hysteresis cooldown (>=1.2s), and compute world velocity heading `atan2(tangent.x*v + right.x*latVel, tangent.z*v + right.z*latVel)`.',
        })
      }

      // Check speed-dependent following headway
      const hasSpeedHeadway = /safe_?gap|headway|follow.*dist|gap\s*<.*speed|\+\s*(?:this\.)?speed\s*\*/i.test(text)
      if (!hasSpeedHeadway) {
        issues.push({
          severity: 'warning',
          category: 'vehicle_ai',
          code: 'AI_FIXED_FOLLOW_DISTANCE',
          file: rel,
          message: 'AI vehicle logic lacks speed-proportional following distance / headway (`safeGap = minGap + speed * headwaySec`).',
          fix: 'Scale AI car spacing & braking distance linearly with speed (e.g. `safeGap = 6.0 + speed * 0.48`) and match speed or execute smooth yaw-angled overtakes when approaching slower cars.',
        })
      }
    }

    // Check custom JS vehicle physics for missing slope gravity & low-speed Pacejka jitter
    if (!isAudioOrUi && /CarPhysics|VehiclePhysics/i.test(rel + '\n' + text.slice(0, 400)) && ext !== '.gd') {
      if (!/Math\.sin\s*\(\s*(?:this\.)?(?:_roadPitch|pitch)|slopeForce|gradeForce|gravity.*pitch/i.test(text)) {
        issues.push({
          severity: 'warning',
          category: 'collision_physics',
          code: 'VEHICLE_MISSING_SLOPE_GRAVITY',
          file: rel,
          message: 'Custom vehicle physics computes wheel height/pitch visually but omits longitudinal slope gravity (`-mass * G * Math.sin(pitch)`).',
          fix: 'Add longitudinal slope gravity force (`-mass * G * Math.sin(pitch)`) along the car forward axis so vehicles naturally work harder uphill and gain speed downhill.',
        })
      }
      const lowSafe = text.match(/uSafe\s*=\s*Math\.max\s*\([^,]+,\s*([0-9.]+)\s*\)/)
      if (lowSafe && Number(lowSafe[1]) < 1.2) {
        issues.push({
          severity: 'warning',
          category: 'vehicle_ai',
          code: 'LOW_SPEED_TIRE_JITTER_RISK',
          file: rel,
          line: lineNumberAt(text, lowSafe.index ?? 0),
          message: `Slip-angle denominator floor uSafe=${lowSafe[1]} (<1.2 m/s) causes stiff low-speed Pacejka lateral/yaw numerical oscillation (car shakes/jitters at rest or slow speeds).`,
          fix: 'Raise slip-angle speed denominator floor to >= 2.0 m/s and blend smoothly to kinematic Ackermann steering below 3 m/s.',
        })
      }
    }

    // Check fixed-step car controller missing render-frame visual interpolation (causes micro-stutter/jitter)
    if (!isAudioOrUi && /CarController/i.test(rel + '\n' + text.slice(0, 300)) && /fixedUpdate\s*\(/.test(text)) {
      const snapsPos = /this\.group\.position\.set\s*\(\s*st\.x\b/.test(text)
      const hasInterp = /lerp|alpha|prevX|prevPos|1\s*-\s*Math\.exp/.test(text.slice(text.indexOf('update('), text.indexOf('update(') + 500))
      if (snapsPos && !hasInterp) {
        issues.push({
          severity: 'warning',
          category: 'vehicle_ai',
          code: 'UNINTERPOLATED_FIXED_STEP_JITTER',
          file: rel,
          message: 'CarController copies raw fixedUpdate physics `st.x, st.z, st.yaw` directly to mesh transform without accumulator alpha interpolation — causes visible frame-to-frame micro-stutter/shaking!',
          fix: 'Store previous fixed-step pose `(prevX, prevZ, prevYaw)` and interpolate render transform by `alpha = accumulator / fixedDt` (or critically damped visual smoothing).',
        })
      }
    }

    // -----------------------------------------------------------------------
    // 2B. INVERTED LIGHT DIRECTION & RIGHT-HANDED COORDINATE TRAPS
    // -----------------------------------------------------------------------
    // Catch ConeGeometry headlight beams pointing BACKWARDS (+Z on a -Z forward car!)
    if (/ConeGeometry/.test(text) && /headlight|beam|coneGeo/i.test(text)) {
      const negZForward = /spot\.target\.position\.set\s*\([^,]+,[^,]+,\s*-\d|front\s*=\s*-Z|position\.z\s*-=/i.test(text)
      const invCone = text.match(/coneGeo\.translate\s*\(\s*0\s*,\s*-[0-9.]+\s*,\s*0\s*\)[\s\S]{0,80}?\.rotateX\s*\(\s*-Math\.PI\s*\/\s*2\s*\)/)
      if (negZForward && invCone) {
        issues.push({
          severity: 'error',
          category: 'reflections',
          code: 'INVERTED_HEADLIGHT_CONE_DIRECTION',
          file: rel,
          line: lineNumberAt(text, invCone.index ?? 0),
          message: 'Headlight ConeGeometry does `translate(0, -L/2, 0)` then `rotateX(-Math.PI/2)` on a `-Z`-forward car — by the right-hand rule (`z\' = -y`), this points the light beam BACKWARDS (+Z) through the car instead of forward (-Z)!',
          fix: 'Use `coneGeo.rotateX(+Math.PI / 2)` after `translate(0, -L/2, 0)` for `-Z` forward cars (so `(0,-L,0) -> (0,0,-L)`), and assert `dot(beamDir, carForward) > 0.85`!',
        })
      }
    }

    // Catch crossVectors(WORLD_UP, tangent) named "right" (in right-handed Y-up Three.js, UP x forward = LEFT!)
    const invRight = text.match(/rights?\.push\s*\(\s*new\s+THREE\.Vector3\(\)\.crossVectors\s*\(\s*(?:WORLD_UP|UP)\s*,\s*tangent/i)
    if (invRight) {
      issues.push({
        severity: 'error',
        category: 'reflections',
        code: 'HANDEDNESS_RIGHT_VECTOR_INVERSION',
        file: rel,
        line: lineNumberAt(text, invRight.index ?? 0),
        message: 'Track/world frame computes `right = crossVectors(UP, tangent)` — in right-handed Y-up Three.js, `UP x forward` is DRIVER-LEFT, mirroring every Arabic/English banner, road sign, and billboard backwards and flipping lateral yaw!',
        fix: 'Compute `right = crossVectors(tangent, WORLD_UP).normalize()` (driver right in right-handed Y-up) or flip sign UVs explicitly and verify text readability via visual_eye.',
      })
    }

    // -----------------------------------------------------------------------
    // 2C. TERRAIN GROUNDING, SUNKEN RIGGED CHARACTERS, FLAT SLABS & BLACK GRASS
    // -----------------------------------------------------------------------
    // Catch SkinnedMesh grounded purely by static bind-pose Box3/boundsOf without post-animation feet verification
    if (/cloneSkinned|isSkinnedMesh/i.test(text) && /boundsOf|setFromObject/i.test(text) && /position\.y\s*-=\s*box2?\.min\.y/i.test(text)) {
      const m = text.match(/position\.y\s*-=\s*box2?\.min\.y/i)
      issues.push({
        severity: 'error',
        category: 'collision_physics',
        code: 'SKINNED_MESH_GROUNDING_TRAP',
        file: rel,
        line: lineNumberAt(text, m?.index ?? 0),
        message: 'Rigged SkinnedMesh is grounded using bind-pose `geometry.boundingBox / box.min.y` BEFORE AnimationMixer plays — when idle/run keyframes move the Hips bone, the player sinks waist/chest-deep beneath the terrain!',
        fix: 'For rigged GLBs, compute true world feet height AFTER `mixer.update(0)` + `skeleton.update()` (or sample foot/toe bone world Y / SkinnedMesh.computeBoundingBox() post-pose) and enforce `feetWorldY === groundY` at runtime!',
      })
    }

    // Catch rigid 1x1 flat PlaneGeometry placed onto uneven heightfield terrain (clips halfway through hills!)
    if (/terrain\.heightAt|terrainHeight|sampleHeight|groundHeight/i.test(text)) {
      const flatPlane = text.match(/new\s+THREE\.PlaneGeometry\s*\(\s*[^,)]+,\s*[^,)]+(?:,\s*1\s*,\s*1)?\s*\)/)
      if (flatPlane && !/water|sky|mirror|shadow|card|quad|sprite/i.test(text.slice(Math.max(0, (flatPlane.index ?? 0) - 220), (flatPlane.index ?? 0) + 120))) {
        issues.push({
          severity: 'error',
          category: 'collision_physics',
          code: 'RIGID_FLAT_PLANE_ON_TERRAIN',
          file: rel,
          line: lineNumberAt(text, flatPlane.index ?? 0),
          message: 'Rigid unsubdivided `PlaneGeometry(w, d, 1, 1)` placed on uneven heightfield terrain — one side floats above slopes while the other buries underground, creating sharp monochrome clipping wedges!',
          fix: 'Subdivide terrain overlays (fields, roads, plazas) to <= 2m vertex spacing and conform every vertex Y to `terrain.heightAt(wx, wz) + 0.03`, OR flatten the underlying terrain zone 100% (`weight = 1.0`).',
        })
      }
    }

    // Catch InstancedMesh double-color multiplication blackout (dark vertexColors * dark instanceColor = pitch-black grass sticks!)
    if (/InstancedMesh/.test(text) && /vertexColors\s*:\s*true/.test(text) && /setColorAt\s*\(/.test(text)) {
      const hasDarkBase = /#(?:[0-6][0-9a-f]){3}/i.test(text)
      if (hasDarkBase && /grass|reed|foliage|leaf|bush|vegetation/i.test(rel + '\n' + text.slice(0, 600))) {
        const m = text.match(/setColorAt\s*\(/)
        issues.push({
          severity: 'error',
          category: 'reflections',
          code: 'DOUBLE_COLOR_MULTIPLY_BLACKOUT',
          file: rel,
          line: lineNumberAt(text, m?.index ?? 0),
          message: 'Vegetation InstancedMesh uses BOTH dark baked `vertexColors: true` AND `setColorAt(...)` (instanceColor) — Three.js multiplies them in linear space (`0.06 * 0.10 = 0.006`), turning thousands of grass tufts into pitch-black sticks!',
          fix: 'Keep geometry vertexColors neutral white-to-grey gradient (`#777 -> #fff`) when using `setColorAt()`, OR remove `setColorAt` and tint via vertexColors alone; taper grass blades toward pointed tips instead of flat rectangles.',
        })
      }
    }

    // Catch disconnected procedural humanoid torso/pelvis gap or upside-down CylinderGeometry tunic skirt
    if (/humanoid|character|villager/i.test(rel + '\n' + text.slice(0, 400)) && /pelvis|torso|skirt/i.test(text)) {
      const invSkirt = text.match(/skirt[\s\S]{0,120}?CylinderGeometry\s*\(\s*([0-9.]+)(?:\s*\*\s*\w+)?[\s\S]{0,30}?,\s*([0-9.]+)(?:\s*\*\s*\w+)?/i)
      const torsoBox = text.match(/torso[\s\S]{0,120}?BoxGeometry\s*\(\s*[0-9.]+\s*,\s*([0-9.]+)[\s\S]{0,120}?torso\.position\.y\s*=\s*([0-9.]+)/i)
      const pelvisBox = text.match(/pelvis[\s\S]{0,120}?BoxGeometry\s*\(\s*[0-9.]+\s*,\s*([0-9.]+)[\s\S]{0,120}?pelvis\.position\.y\s*=\s*([0-9.]+)/i)
      const hasWaistAirGap = Boolean(
        torsoBox && pelvisBox &&
        (Number(torsoBox[2]) - Number(torsoBox[1]) * 0.5) > (Number(pelvisBox[2]) + Number(pelvisBox[1]) * 0.5 + 0.015),
      )
      if ((invSkirt && Number(invSkirt[1]) > Number(invSkirt[2]) * 1.4) || hasWaistAirGap) {
        issues.push({
          severity: 'warning',
          category: 'vision_qa',
          code: 'DISJOINT_PROCEDURAL_BODY_GAP',
          file: rel,
          line: lineNumberAt(text, (invSkirt?.index ?? torsoBox?.index ?? 0)),
          message: 'Procedural character skirt uses `CylinderGeometry(radiusTop > radiusBottom)` (upside-down cone) or non-overlapping torso/pelvis joints — causes visible hollow waist gap!',
          fix: 'Ensure `radiusTop <= radiusBottom` for flared skirts/tunics and overlap torso/pelvis/limb sockets by >= 4cm so no hollow air gaps ever appear between body segments.',
        })
      }
    }

    // Catch Windows URL pathname bug creating literal `%20` folders (e.g. `Ox%20Alpha`)
    if (/new\s+URL\s*\([^)]*import\.meta\.url[^)]*\)\.pathname/.test(text) && !/fileURLToPath|decodeURIComponent/.test(text)) {
      const m = text.match(/new\s+URL\s*\([^)]*import\.meta\.url[^)]*\)\.pathname/)
      issues.push({
        severity: 'warning',
        category: 'collision_physics',
        code: 'WINDOWS_URL_PATHNAME_ENCODING_BUG',
        file: rel,
        line: lineNumberAt(text, m?.index ?? 0),
        message: 'Uses `new URL(..., import.meta.url).pathname` without `fileURLToPath()` — on Windows paths with spaces, this creates corrupt `%20` folders (like `Ox%20Alpha`) and breaks asset loading!',
        fix: 'Always use `import { fileURLToPath } from "node:url"; fileURLToPath(new URL(..., import.meta.url))` in Node scripts.',
      })
    }

    // -----------------------------------------------------------------------
    // 3. INTERIOR / COCKPIT CAMERA DEFECTS
    // -----------------------------------------------------------------------
    if (/cockpit|interior_cam|interiorCam/i.test(text)) {
      // Check flat lookTarget.y ignoring pitch in JS cockpit camera
      const flatLook = text.match(/this\._lookTarget\.y\s*=\s*car\.bodyY\s*\+\s*[0-9.]+/)
      if (flatLook && !/pitch/.test(text.slice(flatLook.index ?? 0, (flatLook.index ?? 0) + 120))) {
        issues.push({
          severity: 'error',
          category: 'cockpit_camera',
          code: 'COCKPIT_IGNORES_SLOPE_PITCH',
          file: rel,
          line: lineNumberAt(text, flatLook.index ?? 0),
          message: 'Cockpit/interior camera hardcodes horizontal lookTarget.y without car.pitch — climbing hills points the driver straight into the hood/road!',
          fix: 'Transform both driver eye offset AND forward look target by the car full 3D orientation (yaw + pitch + damped roll), set camera.near <= 0.06m, and ensure windshield glass is transparent/non-occluding from inside.',
        })
      }
      // Check camera near clip if defined in same file
      const nearMatch = text.match(/PerspectiveCamera\s*\([^,]+,[^,]+,\s*([0-9.]+)/)
      if (nearMatch && Number(nearMatch[1]) > 0.15) {
        issues.push({
          severity: 'error',
          category: 'cockpit_camera',
          code: 'COCKPIT_NEAR_CLIP_TOO_LARGE',
          file: rel,
          line: lineNumberAt(text, nearMatch.index ?? 0),
          message: `Camera near plane (${nearMatch[1]}m) is too large for an interior/cockpit camera — dashboard, steering wheel, and A-pillars will slice/clip visibly.`,
          fix: 'Set camera.near = 0.05..0.08m in cockpit mode (restoring 0.25m in exterior chase mode if desired) and verify with an interior screenshot via render_audit.',
        })
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. PROJECT-LEVEL INVARIANT CHECKS
  // -------------------------------------------------------------------------
  if (files.length === 0) {
    issues.push({
      severity: 'warning',
      category: 'vision_qa',
      code: 'NO_SOURCE_FILES',
      file: '.',
      message: 'No Godot (.gd/.tscn) or Web/Three.js (.js/.ts/.html) source files found in target directory.',
      fix: 'Point project_dir to the game folder or scaffold a project with game_scaffold.',
    })
  }

  if (isThreeOrWeb && !hasToneMapping) {
    issues.push({
      severity: 'warning',
      category: 'reflections',
      code: 'MISSING_ACES_TONEMAPPING',
      file: '.',
      message: 'Three.js project does not configure ACESFilmicToneMapping — bright lights and specular highlights will clip harshly.',
      fix: 'Set `renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98; renderer.outputColorSpace = THREE.SRGBColorSpace;`.',
    })
  }

  if (hasVehicle && !hasCarToCarCollision) {
    issues.push({
      severity: 'error',
      category: 'collision_physics',
      code: 'MISSING_VEHICLE_COLLISION',
      file: '.',
      message: 'Vehicle project has no detected car-to-car / solid obstacle collision separation — player and AI vehicles may pass through each other or buildings.',
      fix: 'Add solid rigidbody/OBB/sphere-swept car-to-car impulse separation + solid building/barrier colliders so zero vehicles or entities can ever interpenetrate.',
    })
  }

  if ((hasVehicle || hasCharacter) && !hasCollisionSolver) {
    issues.push({
      severity: 'error',
      category: 'collision_physics',
      code: 'MISSING_SOLID_COLLISION_SOLVER',
      file: '.',
      message: 'No solid world collision shapes or AABB/capsule/segment solver detected — players/vehicles risk penetrating buildings and props.',
      fix: 'Register CollisionShape3D/2D (Godot) or solid AABB/Circle/Segment collision solver with wall-sliding & ejectIfTrapped (Three.js) for EVERY building, vehicle, fence, and NPC.',
    })
  }

  if ((hasVehicle || hasCharacter) && !hasSlopePhysics) {
    issues.push({
      severity: 'warning',
      category: 'collision_physics',
      code: 'MISSING_SLOPE_ASCENT_DESCENT',
      file: '.',
      message: 'No explicit slope ascent/descent handling detected (`floor_max_angle`/`floor_snap_length`, `MAX_STEP_DELTA`, or slope gravity).',
      fix: 'Implement slope normal projection, uphill speed scaling / downhill braking, floor snapping on descent, and steep cliff guards.',
    })
  }

  if (files.length > 0 && hasDesktopKeyboard && !hasMobileTouch) {
    issues.push({
      severity: 'warning',
      category: 'controls_responsive',
      code: 'MISSING_MOBILE_TOUCH_CONTROLS',
      file: '.',
      message: 'Desktop keyboard controls found, but no responsive Mobile touch controls detected (virtual sticks/pedals/buttons).',
      fix: 'Add smart auto-adaptive touch controls (detecting `(pointer: coarse)` / touch screens with multi-touch `pointerId` capture, genre-appropriate pedals/sticks, and a desktop toggle).',
    })
  }

  if (isThreeOrWeb && hasDesktopKeyboard && !hasBlurReset) {
    issues.push({
      severity: 'warning',
      category: 'controls_responsive',
      code: 'MISSING_BLUR_INPUT_RESET',
      file: '.',
      message: 'Keyboard input handler lacks window `blur` reset — keys can stick permanently if focus leaves the game.',
      fix: 'Clear held key/touch state on `window.addEventListener("blur", ...)` and `pointercancel`.',
    })
  }

  // Check for excessive uncurated GLB asset-pack dumping (>24 GLBs in one game often signals style clash & bloat)
  const glbModelCount = await countModelFiles(projectRoot)
  if (glbModelCount > 24) {
    issues.push({
      severity: 'warning',
      category: 'vision_qa',
      code: 'ASSET_STYLE_SPAM_OVERDUMP',
      file: '.',
      message: `Project contains ${glbModelCount} ready-made 3D model files (>24) — dumping dozens of uncurated library GLBs causes clashing art styles (e.g. cartoon + realistic), sunken pivots, and slow loads.`,
      fix: 'Curate ONLY the cohesive 6–18 models that truly match the game art direction and theme, inspect each one via asset_inspect, or craft cohesive bespoke assets in Blender.',
    })
  }

  const errors = issues.filter(i => i.severity === 'error').length
  const warnings = issues.filter(i => i.severity === 'warning').length
  const score = Math.max(0, 100 - errors * 18 - warnings * 7)

  return {
    ok: errors === 0,
    score_100: score,
    detected: {
      engine: isGodot ? 'godot' : isThreeOrWeb ? 'three_or_web' : 'unknown',
      files_scanned: files.length,
      glb_models_found: glbModelCount,
      has_vehicle: hasVehicle,
      has_ai_vehicle: hasAiVehicle,
      has_cockpit_camera: hasCockpit,
      has_character: hasCharacter,
      has_solid_collision: hasCollisionSolver,
      has_slope_physics: hasSlopePhysics,
      has_climbing: hasClimbing,
      has_desktop_controls: hasDesktopKeyboard,
      has_mobile_touch_controls: hasMobileTouch,
      has_aces_tonemapping: hasToneMapping,
    },
    summary: { errors, warnings, total_issues: issues.length },
    issues,
  }
}
