/**
 * World Realism Architect — Nature, Physics, Natural PBR Color Science,
 * Zero-Gap Architecture/Bridge Engineering & AAA Camera Blueprints.
 * Equips ANY AI model to handle arbitrary/random game requests with physically
 * grounded lighting, realistic natural palettes (ZERO cliché neon/artificial hues),
 * real physics constants, seamless bridge/building grounding, and studio cameras.
 */
import { fileURLToPath } from 'node:url'

export const BIOME_PRESETS = [
  'temperate_forest',
  'desert_dunes',
  'alpine_snow',
  'coastal_ocean',
  'mediterranean_village',
  'urban_daylight',
  'overcast_rain',
  'golden_hour',
  'moonlit_night',
  'interior_natural',
] as const

export type BiomePreset = (typeof BIOME_PRESETS)[number]

interface BiomeSpec {
  id: BiomePreset
  label_ar: string
  sun_elevation_deg: number
  sun_azimuth_deg: number
  sun_kelvin: number
  sun_hex: string
  sun_energy: number
  sky_top_hex: string
  sky_horizon_hex: string
  ground_bounce_hex: string
  fog_hex: string
  fog_density_godot: number
  fog_density_three: number
  exposure: number
  natural_palette: Record<string, { hex: string; roughness: number; metallic: number }>
  atmosphere_notes: string[]
}

const BIOMES: Record<BiomePreset, BiomeSpec> = {
  temperate_forest: {
    id: 'temperate_forest',
    label_ar: 'غابة وطبيعة معتدلة',
    sun_elevation_deg: 46,
    sun_azimuth_deg: 135,
    sun_kelvin: 5600,
    sun_hex: '#fff4e2',
    sun_energy: 1.45,
    sky_top_hex: '#3b6ea5',
    sky_horizon_hex: '#b8cde0',
    ground_bounce_hex: '#3f4736',
    fog_hex: '#b8c9d6',
    fog_density_godot: 0.0045,
    fog_density_three: 0.0055,
    exposure: 1.02,
    natural_palette: {
      grass_meadow: { hex: '#4f6437', roughness: 0.86, metallic: 0.0 },
      pine_foliage: { hex: '#2e452b', roughness: 0.80, metallic: 0.0 },
      oak_bark:     { hex: '#524234', roughness: 0.90, metallic: 0.0 },
      dirt_trail:   { hex: '#6e5a46', roughness: 0.92, metallic: 0.0 },
      granite_rock: { hex: '#6f716e', roughness: 0.85, metallic: 0.0 },
      river_water:  { hex: '#2d4d52', roughness: 0.08, metallic: 0.1 },
    },
    atmosphere_notes: [
      'Avoid electric/saturated greens (#00ff00); real chlorophyll sits in muted olive-green (saturation 0.25-0.45, value 0.22-0.42).',
      'Scatter dense grass/ferns near trails and water edges; keep rocky steep slopes (>34 deg) bare stone/gravel.',
      'Use subtle directional shadow tint from sky hemisphere fill so forest shadows stay cool blue-gray, never pure black.',
    ],
  },
  desert_dunes: {
    id: 'desert_dunes',
    label_ar: 'صحراء وكثبان رملية',
    sun_elevation_deg: 54,
    sun_azimuth_deg: 150,
    sun_kelvin: 5900,
    sun_hex: '#fff6e6',
    sun_energy: 1.75,
    sky_top_hex: '#356ba8',
    sky_horizon_hex: '#dfd2bc',
    ground_bounce_hex: '#a6875f',
    fog_hex: '#dfd0b8',
    fog_density_godot: 0.0055,
    fog_density_three: 0.0065,
    exposure: 0.96,
    natural_palette: {
      warm_sand:    { hex: '#c7a574', roughness: 0.88, metallic: 0.0 },
      packed_dune:  { hex: '#ad8958', roughness: 0.91, metallic: 0.0 },
      sandstone:    { hex: '#9c7858', roughness: 0.89, metallic: 0.0 },
      mudbrick:     { hex: '#b5926a', roughness: 0.93, metallic: 0.0 },
      dry_shrub:    { hex: '#666948', roughness: 0.88, metallic: 0.0 },
      weathered_wood:{ hex: '#6b5139', roughness: 0.85, metallic: 0.0 },
    },
    atmosphere_notes: [
      'Warm ground bounce light (#a6875f) softens undersides of arches, rocks, and vehicles realistically.',
      'Use subtle aerial dust haze matching horizon color so distant dunes fade smoothly with depth.',
      'Never use flat yellow (#ffff00) for sand; real desert sand blends ochre, tan, and subtle terracotta shadows.',
    ],
  },
  alpine_snow: {
    id: 'alpine_snow',
    label_ar: 'جبال ثلجية باردة',
    sun_elevation_deg: 34,
    sun_azimuth_deg: 120,
    sun_kelvin: 6200,
    sun_hex: '#f4f7ff',
    sun_energy: 1.35,
    sky_top_hex: '#325a8c',
    sky_horizon_hex: '#cddae8',
    ground_bounce_hex: '#8ca0b8',
    fog_hex: '#c9d7e6',
    fog_density_godot: 0.006,
    fog_density_three: 0.007,
    exposure: 0.94,
    natural_palette: {
      fresh_snow:   { hex: '#d8e0e8', roughness: 0.62, metallic: 0.0 },
      ice_glacier:  { hex: '#9ab9d1', roughness: 0.16, metallic: 0.05 },
      alpine_rock:  { hex: '#52565c', roughness: 0.86, metallic: 0.0 },
      dark_spruce:  { hex: '#263a2e', roughness: 0.82, metallic: 0.0 },
      timber_cabin: { hex: '#5b4331', roughness: 0.84, metallic: 0.0 },
    },
    atmosphere_notes: [
      'CRITICAL: Never set snow albedo to pure white #ffffff (1.0) — it clips ACES highlights! Keep snow at #d4dde6 (~0.80 sRGB).',
      'Snow shadows naturally shift cool pale blue (#8ca0b8 bounce) against warm-neutral direct sun.',
    ],
  },
  coastal_ocean: {
    id: 'coastal_ocean',
    label_ar: 'ساحل وبحر مفتوح',
    sun_elevation_deg: 48,
    sun_azimuth_deg: 160,
    sun_kelvin: 5700,
    sun_hex: '#fff7ea',
    sun_energy: 1.6,
    sky_top_hex: '#2f6cad',
    sky_horizon_hex: '#bdd9eb',
    ground_bounce_hex: '#5d7c8a',
    fog_hex: '#c2dae8',
    fog_density_godot: 0.0035,
    fog_density_three: 0.0042,
    exposure: 1.0,
    natural_palette: {
      deep_sea:     { hex: '#1c445c', roughness: 0.07, metallic: 0.08 },
      shallow_reef: { hex: '#2e7880', roughness: 0.09, metallic: 0.05 },
      wet_sand:     { hex: '#8c785c', roughness: 0.28, metallic: 0.0 },
      dry_beach:    { hex: '#cbb792', roughness: 0.88, metallic: 0.0 },
      coastal_cliff:{ hex: '#7c786e', roughness: 0.88, metallic: 0.0 },
      dock_wood:    { hex: '#6e5c4c', roughness: 0.86, metallic: 0.0 },
    },
    atmosphere_notes: [
      'Water needs Fresnel reflection (low roughness 0.06-0.12, IOR 1.333) + gentle dual-frequency wave normal animation.',
      'Transition shore sand roughness smoothly from dry (0.88) to damp waterline (0.25).',
    ],
  },
  mediterranean_village: {
    id: 'mediterranean_village',
    label_ar: 'قرية تراثية / ريفية مشمسة',
    sun_elevation_deg: 42,
    sun_azimuth_deg: 140,
    sun_kelvin: 5300,
    sun_hex: '#ffefd6',
    sun_energy: 1.55,
    sky_top_hex: '#3a6fa6',
    sky_horizon_hex: '#cad9e4',
    ground_bounce_hex: '#7e6e58',
    fog_hex: '#ccd6de',
    fog_density_godot: 0.004,
    fog_density_three: 0.0048,
    exposure: 1.02,
    natural_palette: {
      lime_plaster: { hex: '#d4cbb8', roughness: 0.86, metallic: 0.0 },
      terracotta:   { hex: '#9e563b', roughness: 0.80, metallic: 0.0 },
      cobblestone:  { hex: '#767168', roughness: 0.82, metallic: 0.0 },
      olive_leaf:   { hex: '#5b6645', roughness: 0.78, metallic: 0.0 },
      aged_oak:     { hex: '#5c4430', roughness: 0.84, metallic: 0.0 },
      wrought_iron: { hex: '#34363a', roughness: 0.48, metallic: 0.85 },
    },
    atmosphere_notes: [
      'Vary plaster/stone brightness ±6% across neighboring houses so a village feels hand-built, not copy-pasted.',
      'Seat every building foundation -0.25m into sloped ground and align stone steps flush to street height.',
    ],
  },
  urban_daylight: {
    id: 'urban_daylight',
    label_ar: 'مدينة واقعية نهارية',
    sun_elevation_deg: 50,
    sun_azimuth_deg: 145,
    sun_kelvin: 5600,
    sun_hex: '#fff5e8',
    sun_energy: 1.5,
    sky_top_hex: '#4271a3',
    sky_horizon_hex: '#c3d0db',
    ground_bounce_hex: '#575a5e',
    fog_hex: '#c2ccd4',
    fog_density_godot: 0.0038,
    fog_density_three: 0.0045,
    exposure: 1.0,
    natural_palette: {
      asphalt_dry:  { hex: '#383a3e', roughness: 0.84, metallic: 0.0 },
      sidewalk:     { hex: '#8f8e88', roughness: 0.86, metallic: 0.0 },
      concrete:     { hex: '#7c7d7a', roughness: 0.85, metallic: 0.0 },
      brick_warm:   { hex: '#82493a', roughness: 0.84, metallic: 0.0 },
      window_glass: { hex: '#4b6170', roughness: 0.08, metallic: 0.15 },
      brushed_steel:{ hex: '#8e9399', roughness: 0.34, metallic: 0.90 },
    },
    atmosphere_notes: [
      'Real dry asphalt is mid-dark charcoal (#35373b), never pitch black (#000000); road markings are off-white (#cfccc2).',
      'Maintain strict street/sidewalk curb heights (0.14-0.18m) and smooth ramp transitions at driveways & bridges.',
    ],
  },
  overcast_rain: {
    id: 'overcast_rain',
    label_ar: 'طقس غائم وممطر',
    sun_elevation_deg: 38,
    sun_azimuth_deg: 110,
    sun_kelvin: 6800,
    sun_hex: '#dbe5f0',
    sun_energy: 0.72,
    sky_top_hex: '#5c6978',
    sky_horizon_hex: '#8f9ba8',
    ground_bounce_hex: '#3b4045',
    fog_hex: '#8b97a3',
    fog_density_godot: 0.011,
    fog_density_three: 0.013,
    exposure: 1.04,
    natural_palette: {
      wet_asphalt:  { hex: '#26292d', roughness: 0.18, metallic: 0.0 },
      wet_stone:    { hex: '#4c5052', roughness: 0.26, metallic: 0.0 },
      wet_foliage:  { hex: '#2c4028', roughness: 0.38, metallic: 0.0 },
      mud_earth:    { hex: '#473c31', roughness: 0.32, metallic: 0.0 },
      damp_wood:    { hex: '#433428', roughness: 0.42, metallic: 0.0 },
    },
    atmosphere_notes: [
      'Wet surfaces darken in albedo (~25-35% darker) and drop sharply in roughness (0.15-0.35) to catch sky reflections.',
      'Soft diffused shadows + gentle fog depth convey overcast realism better than harsh sunlight.',
    ],
  },
  golden_hour: {
    id: 'golden_hour',
    label_ar: 'ساعة الغروب الذهبية',
    sun_elevation_deg: 14,
    sun_azimuth_deg: 255,
    sun_kelvin: 3400,
    sun_hex: '#ffb873',
    sun_energy: 1.65,
    sky_top_hex: '#334d7a',
    sky_horizon_hex: '#e09a68',
    ground_bounce_hex: '#694e3f',
    fog_hex: '#d69f76',
    fog_density_godot: 0.0065,
    fog_density_three: 0.0075,
    exposure: 1.03,
    natural_palette: {
      warm_stone:   { hex: '#8c7662', roughness: 0.85, metallic: 0.0 },
      meadow_gold:  { hex: '#5b6335', roughness: 0.85, metallic: 0.0 },
      earth_path:   { hex: '#6c5340', roughness: 0.90, metallic: 0.0 },
      water_sunset: { hex: '#334857', roughness: 0.08, metallic: 0.12 },
      warm_lantern: { hex: '#ffbf69', roughness: 0.35, metallic: 0.0 },
    },
    atmosphere_notes: [
      'Low sun (12-18 deg) creates long dramatic natural shadows and rich warm/cool contrast (amber sun vs indigo sky fill).',
    ],
  },
  moonlit_night: {
    id: 'moonlit_night',
    label_ar: 'ليل طبيعي مقمر',
    sun_elevation_deg: 28,
    sun_azimuth_deg: 210,
    sun_kelvin: 7800,
    sun_hex: '#9fbce0',
    sun_energy: 0.36,
    sky_top_hex: '#0d1626',
    sky_horizon_hex: '#1e2e45',
    ground_bounce_hex: '#141a24',
    fog_hex: '#192436',
    fog_density_godot: 0.012,
    fog_density_three: 0.015,
    exposure: 1.12,
    natural_palette: {
      night_stone:  { hex: '#484c52', roughness: 0.84, metallic: 0.0 },
      night_foliage:{ hex: '#233325', roughness: 0.82, metallic: 0.0 },
      night_wood:   { hex: '#4a3b2e', roughness: 0.86, metallic: 0.0 },
      torch_amber:  { hex: '#ffae52', roughness: 0.35, metallic: 0.0 },
      moon_water:   { hex: '#162738', roughness: 0.07, metallic: 0.1 },
    },
    atmosphere_notes: [
      'Real moonlight is cool desaturated silver-blue; pair with warm amber lanterns/torches/headlights (2700K #ffae52) for readable silhouettes — NO artificial neon cyan/magenta glows.',
      'Ensure player visibility and readable navigation landmarks at all times.',
    ],
  },
  interior_natural: {
    id: 'interior_natural',
    label_ar: 'فضاء داخلي بإضاءة واقعية',
    sun_elevation_deg: 36,
    sun_azimuth_deg: 130,
    sun_kelvin: 4800,
    sun_hex: '#ffebd2',
    sun_energy: 1.05,
    sky_top_hex: '#4e5d6e',
    sky_horizon_hex: '#8e98a3',
    ground_bounce_hex: '#574e44',
    fog_hex: '#3b3c3f',
    fog_density_godot: 0.002,
    fog_density_three: 0.002,
    exposure: 1.05,
    natural_palette: {
      plaster_wall: { hex: '#cbc5b9', roughness: 0.86, metallic: 0.0 },
      hardwood:     { hex: '#6e4e35', roughness: 0.46, metallic: 0.0 },
      matte_stone:  { hex: '#696864', roughness: 0.78, metallic: 0.0 },
      warm_fabric:  { hex: '#635347', roughness: 0.90, metallic: 0.0 },
      aged_brass:   { hex: '#9c7d48', roughness: 0.34, metallic: 0.88 },
    },
    atmosphere_notes: [
      'Use warm practical fixtures (3000K-3500K) + cool daylight window bounce + subtle reflection probe / RoomEnvironment.',
      'Keep ceiling height realistic (2.8-4.2m), doorways >= 2.1m high × 1.05m wide so third-person cameras never clip.',
    ],
  },
}

function detectBiome(prompt: string, explicitBiome?: string): BiomePreset {
  if (explicitBiome && (BIOME_PRESETS as readonly string[]).includes(explicitBiome.toLowerCase())) {
    return explicitBiome.toLowerCase() as BiomePreset
  }
  const s = `${explicitBiome ?? ''} ${prompt}`.toLowerCase()
  if (/desert|dune|oasis|sand|canyon|sahara|صحرا|رمال|كثبان|واحة|وادي/.test(s)) return 'desert_dunes'
  if (/snow|ice|winter|glacier|arctic|mountain|alpine|ثلج|شتاء|جليد|جبل ثلجي/.test(s)) return 'alpine_snow'
  if (/ocean|sea|island|beach|coast|pirate|ship|harbor|بحر|جزير|ساحل|شاطئ|سفينة|ميناء/.test(s)) return 'coastal_ocean'
  if (/rain|storm|fog|mist|swamp|overcast|مطر|عاصف|ضباب|مستنقع|غائم/.test(s)) return 'overcast_rain'
  if (/sunset|dusk|dawn|golden|غروب|شروق|مساء/.test(s)) return 'golden_hour'
  if (/night|moon|horror|dark|grave|zombie|ليل|قمر|رعب|ظلام|زومبي/.test(s)) return 'moonlit_night'
  if (/village|medieval|castle|farm|rural|tavern|قرية|ريف|قلعة|مزرعة|تراث/.test(s)) return 'mediterranean_village'
  if (/city|urban|street|highway|race|car|traffic|downtown|مدينة|شارع|طريق|سباق|سيار/.test(s)) return 'urban_daylight'
  if (/room|interior|office|museum|lab|house|dungeon|غرفة|داخل|متحف|مكتب|منزل/.test(s)) return 'interior_natural'
  return 'temperate_forest'
}

function buildCameraSpec(genre: string) {
  const g = genre.toLowerCase()
  if (/fps|first[- ]?person|منظور أول|تصويب/.test(g)) {
    return {
      rig: 'First-Person Eye Rig',
      eye_height_m: 1.65,
      fov_deg: 72,
      ads_fov_deg: 46,
      near_m: 0.08,
      far_m: 450,
      pitch_clamp_deg: [-82, 82],
      anti_clip: 'Keep viewmodel depth clear / secondary near range so weapon never clips walls.',
    }
  }
  if (/rac|car|driv|vehicle|rally|سباق|سيار|قيادة/.test(g)) {
    return {
      rig: 'Velocity-Damped Chase Cam + Hood Toggle',
      distance_m: 5.4,
      height_m: 2.0,
      fov_base_deg: 64,
      fov_max_speed_deg: 80,
      damping_rate: 7.5,
      anti_clip: 'Swept raycast/SpringArm3D from car roof to camera with 0.30m wall cushion.',
    }
  }
  if (/strat|rts|city|build|tycoon|sim|tower|استراتيج|بناء|مدينة|مزرعة|دفاع/.test(g)) {
    return {
      rig: 'Bounded Isometric / Orbital Strategy Cam',
      pitch_deg: 48,
      fov_deg: 45,
      zoom_range_m: [10, 65],
      pan_damping: 10.0,
      anti_clip: 'Clamp camera target strictly inside playable terrain bounds; lift Y above ground_at(x,z) + min_height.',
    }
  }
  if (/2d|platform|rpg2d|puzzle|منصات|لغز|ألغاز/.test(g)) {
    return {
      rig: 'Smoothed 2D / Framed Orthographic Cam',
      look_ahead_px: 64,
      smoothing_rate: 8.0,
      anti_clip: 'Set strict camera limits matching TileMapLayer / board edges so void outside level is never visible.',
    }
  }
  return {
    rig: 'Over-Shoulder / Third-Person SpringArm3D Rig',
    pivot_height_m: 1.55,
    shoulder_offset_m: 0.42,
    distance_m: 3.8,
    fov_deg: 65,
    near_m: 0.1,
    far_m: 500,
    pitch_clamp_deg: [-65, 48],
    damping_rate: 10.0,
    anti_clip: 'MANDATORY SpringArm3D (Godot) or swept raycast (Three.js) with 0.25m margin — camera NEVER penetrates terrain, walls, or bridges.',
  }
}

export function buildWorldRealismPlan(opts: {
  prompt?: string
  biome?: string
  genre?: string
  engine?: string
}) {
  const prompt = (opts.prompt ?? '').trim()
  const genre = (opts.genre ?? prompt).trim()
  const biomeId = detectBiome(prompt, opts.biome)
  const biome = BIOMES[biomeId]
  const engine = (opts.engine ?? 'godot').trim().toLowerCase()

  return {
    ok: true,
    biome: biome.id,
    biome_ar: biome.label_ar,
    engine,
    guide_book: fileURLToPath(new URL('../guides/nature-physics-color-camera.md', import.meta.url)),
    naming_and_identity_policy: {
      forbidden_cliches: ['Neon', 'Cyber', 'Shadow Runner', 'نيون', 'سايبر'],
      rule_ar: 'اختر اسماً عربياً أو إنجليزياً أصيلاً مشتقاً من المكان والطبيعة والميكانيكا الفعلية للطلب — يُمنع تماماً تسمية أي لعبة بـ «نيون» أو استخدام ألوان متوهجة مصطنعة إلا إذا طلب العميل ذلك حرفياً.',
      rule_en: 'Choose an original, grounded title derived from the actual setting, landscape, culture, or mechanic — NEVER default to cliché "Neon/Cyber" names or artificial fluorescent palettes unless explicitly requested.',
    },
    lighting_and_atmosphere: {
      sun_elevation_deg: biome.sun_elevation_deg,
      sun_azimuth_deg: biome.sun_azimuth_deg,
      sun_kelvin: biome.sun_kelvin,
      sun_color_hex: biome.sun_hex,
      sun_energy: biome.sun_energy,
      sky_top_hex: biome.sky_top_hex,
      sky_horizon_hex: biome.sky_horizon_hex,
      ground_bounce_hex: biome.ground_bounce_hex,
      fog_color_hex: biome.fog_hex,
      fog_density_godot: biome.fog_density_godot,
      fog_density_three: biome.fog_density_three,
      tonemapping: 'ACESFilmic',
      exposure: biome.exposure,
      notes: biome.atmosphere_notes,
    },
    natural_pbr_palette: biome.natural_palette,
    color_science_rules: [
      'Real-world diffuse albedo stays between 0.04 (dark charcoal) and 0.82 (clean snow/chalk) — NEVER pure #000000 or #ffffff.',
      'Keep environmental/terrain saturation natural (0.15-0.48); reserve higher saturation strictly for small focal points (flags, flowers, pickups, HUD indicators).',
      'Roughness drives realism: matte earth/stone/plaster 0.78-0.94, weathered wood 0.72-0.88, painted metal 0.25-0.45, bare metal 0.18-0.38, water/glass 0.05-0.12.',
      'Use blender_studio_detail to bake Ambient Occlusion (cavity darkening) + subtle convex edge wear into every hero/architectural GLB.',
    ],
    physics_and_world_engineering: {
      gravity_earth_mps2: 9.81,
      gravity_responsive_character_mps2: 18.5,
      max_walkable_slope_deg: 38,
      max_vehicle_ramp_slope_deg: 18,
      max_step_height_m: 0.38,
      water_buoyancy_density: 1.0,
      water_drag_coeff: 2.6,
      human_scale_m: { character_h: 1.75, door_h: 2.15, door_w: 1.05, floor_story_h: 3.2, lane_w: 3.5, guard_rail_h: 1.05 },
    },
    zero_gap_architecture_and_bridges: {
      foundation_skirt_rule: 'Extend every building/pillar/wall foundation 0.25-0.45m BELOW ground_at(x, z) so sloped terrain NEVER reveals a floating gap under any corner.',
      bridge_alignment_rule: 'Align bridge deck ends flush with road/terrain entry height (delta <= 0.02m), keep bridge approach slope <= 18 deg (vehicles) or <= 30 deg (pedestrians), anchor stone/concrete abutments deep into banks, and attach full-length StaticBody/Box colliders + guardrails so players/cars NEVER fall through seams.',
      road_continuity_rule: 'Sample terrain height along every road/track segment with <= 1.5m spacing and conform road mesh vertices +0.03m above terrain with smooth bank blending — ZERO torn gaps or Z-fighting.',
      collision_rule: 'Every solid building, bridge deck, pillar, guardrail, boulder, and boundary wall MUST have a real collider (-col/-convcol or CollisionShape3D / Rapier collider). Validate with scene_world_audit before delivery!',
    },
    camera_blueprint: buildCameraSpec(genre),
    verification_pipeline: [
      '1) Call game_build_guide + world_realism_architect before coding.',
      '2) For custom 3D assets: build quad meshes via blender_code (`dsh.*`) -> upgrade surface realism with blender_studio_detail (AO+curvature+micro-detail) -> audit with mesh_topology_audit -> render diagnostic/ortho_6 via blender_turntable.',
      '3) Place buildings/bridges/roads using zero-gap foundation & tangent rules.',
      '4) Run scene_world_audit on the scene (.tscn or scene.json) to certify ZERO floating objects, ZERO steep/gapped bridges, 100% solid collision coverage, and natural color compliance!',
      '5) Run godot_scene_audit + godot_verify (Godot) or game_playtest (Three.js).',
    ],
  }
}
