/**
 * Reads what a GLB holds from its JSON header alone, without loading meshes or pictures:
 * a gallery of hundreds of models can show triangle counts and clip names at once.
 */
import { promises as fs } from 'node:fs'

export interface GlbInfo {
  /** False when a viewer cannot open the file; `problem` says why. */
  ok: boolean
  problem?: 'not-glb' | 'gltf-1' | 'broken'
  tris: number
  meshes: number
  materials: number
  joints: number
  clips: string[]
}

const EMPTY: Omit<GlbInfo, 'ok'> = { tris: 0, meshes: 0, materials: 0, joints: 0, clips: [] }
const GLB_MAGIC = 0x46546c67
const JSON_CHUNK = 0x4e4f534a
/** A header larger than this is not a description of a model. */
const MAX_HEADER = 64 * 1024 * 1024

interface GltfHeader {
  accessors?: Array<{ count?: number }>
  meshes?: Array<{ primitives?: Array<{ mode?: number, indices?: number, attributes?: Record<string, number> }> }>
  materials?: object[]
  skins?: Array<{ joints?: number[] }>
  animations?: Array<{ name?: string }>
}

/** Counts from a parsed glTF 2.0 header. */
function summarize(js: GltfHeader): GlbInfo {
  let tris = 0
  for (const mesh of js.meshes ?? []) {
    for (const p of mesh.primitives ?? []) {
      if ((p.mode ?? 4) !== 4) continue
      const index = p.indices ?? p.attributes?.POSITION
      tris += Math.floor((index === undefined ? 0 : js.accessors?.[index]?.count ?? 0) / 3)
    }
  }
  return {
    ok: true,
    tris,
    meshes: js.meshes?.length ?? 0,
    materials: js.materials?.length ?? 0,
    joints: (js.skins ?? []).reduce((n, s) => n + (s.joints?.length ?? 0), 0),
    clips: (js.animations ?? []).map((a, i) => a.name !== undefined && a.name !== '' ? a.name : `clip ${i + 1}`),
  }
}

const cache = new Map<string, { stamp: string, info: GlbInfo }>()

/**
 * Describes one GLB. Answers come from memory while size and time of the file stay the same.
 * @param file - absolute path.
 * @returns counts and clip names; `ok: false` with a reason instead of an exception for files no viewer can open.
 */
export async function readGlbInfo(file: string): Promise<GlbInfo> {
  const handle = await fs.open(file, 'r')
  try {
    const st = await handle.stat()
    const stamp = `${st.size}:${st.mtimeMs}`
    const known = cache.get(file)
    if (known !== undefined && known.stamp === stamp) return known.info
    const keep = (info: GlbInfo): GlbInfo => { cache.set(file, { stamp, info }); return info }
    const head = Buffer.alloc(20)
    const { bytesRead } = await handle.read(head, 0, 20, 0)
    if (bytesRead < 20 || head.readUInt32LE(0) !== GLB_MAGIC) return keep({ ok: false, problem: 'not-glb', ...EMPTY })
    if (head.readUInt32LE(4) !== 2) return keep({ ok: false, problem: 'gltf-1', ...EMPTY })
    const length = head.readUInt32LE(12)
    if (head.readUInt32LE(16) !== JSON_CHUNK || length > MAX_HEADER || length > st.size) return keep({ ok: false, problem: 'broken', ...EMPTY })
    const body = Buffer.alloc(length)
    await handle.read(body, 0, length, 20)
    try {
      return keep(summarize(JSON.parse(body.toString('utf8')) as GltfHeader))
    } catch {
      // SyntaxError: the header is cut short or damaged.
      return keep({ ok: false, problem: 'broken', ...EMPTY })
    }
  } finally {
    await handle.close()
  }
}
