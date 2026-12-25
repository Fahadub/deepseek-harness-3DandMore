/**
 * Small moving pictures of the models in the gallery: eight views side by side in one WebP
 * strip. The first view is the still picture, the others play while the pointer rests on it.
 *
 * Strips of the models that ship with the harness are in tools-suite/asset-thumbs. For the
 * user's own models the browser draws the strip once (see web/thumbs.js) and sends it
 * here; it is kept in the tools folder of the machine.
 */
import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { toolsHome } from './util.ts'

/** Views in one strip. */
export const THUMB_FRAMES = 8
const SHIPPED = fileURLToPath(new URL('../../asset-thumbs/', import.meta.url))
const MAX_BYTES = 600 * 1024

function key(text: string): string {
  return createHash('sha1').update(text).digest('hex').slice(0, 16)
}

/**
 * Name of the strip that ships with the harness for a model.
 * @param name - file name of the model.
 * @param size - its size in bytes; a changed file gets no outdated picture.
 * @returns file name inside tools-suite/asset-thumbs.
 */
export function shippedThumbName(name: string, size: number): string {
  return `${key(`${name.normalize('NFC')}:${size}`)}.webp`
}

async function ownThumbPath(abs: string): Promise<string> {
  const st = await fs.stat(abs)
  return path.join(toolsHome(), 'thumbs', `${key(`${path.resolve(abs)}:${st.size}:${Math.round(st.mtimeMs)}`)}.webp`)
}

/**
 * Finds the strip of a model.
 * @param abs - absolute path of the model.
 * @returns the WebP bytes, or null when none has been drawn yet.
 */
export async function findThumb(abs: string): Promise<Buffer | null> {
  const st = await fs.stat(abs)
  for (const file of [path.join(SHIPPED, shippedThumbName(path.basename(abs), st.size)), await ownThumbPath(abs)]) {
    try {
      return await fs.readFile(file)
    } catch {
      // ENOENT: not drawn yet, or not a model that ships with the harness.
    }
  }
  return null
}

/**
 * Keeps a strip that the browser has drawn.
 * @param abs - absolute path of the model.
 * @param data - WebP bytes; anything else is refused.
 */
export async function saveThumb(abs: string, data: Buffer): Promise<void> {
  if (data.length > MAX_BYTES || data.length < 100 || data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 12) !== 'WEBP') {
    throw new Error('A WebP picture of at most 600 KB is expected. / يلزم إرسال صورة WebP')
  }
  const file = await ownThumbPath(abs)
  await fs.mkdir(path.dirname(file), { recursive: true })
  const part = `${file}.${process.pid}-${Date.now()}`
  await fs.writeFile(part, data)
  await fs.rename(part, file)
}
