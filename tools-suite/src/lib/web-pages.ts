/**
 * Serves the pages and scripts that live as plain files in tools-suite/web.
 *
 * A page is an HTML file with three marks that are filled in here: the shared look
 * (UI_KIT), the script that applies theme and language before the first paint (UI_BOOT) and
 * the import map of the bundled three.js (THREE_IMPORTMAP).
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import type { ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { THREE_IMPORTMAP, UI_BASE, UI_BOOT, UI_MOTION, UI_TOKENS } from './ui-kit.ts'
import { mimeFor, sendJson, sendText } from './util.ts'

/** Folder of the pages and their scripts. */
export const WEB = fileURLToPath(new URL('../../web/', import.meta.url))
const MARKS: Record<string, string> = {
  '/*UI_KIT*/': UI_TOKENS + UI_BASE + UI_MOTION,
  '/*UI_BOOT*/': UI_BOOT,
  '/*THREE_IMPORTMAP*/': THREE_IMPORTMAP,
}

/**
 * Fills in the marks of a page.
 * @param html - text of the page file.
 * @returns the page with the shared look, the boot script and the import map.
 */
export function fillMarks(html: string): string {
  return Object.entries(MARKS).reduce((text, [mark, value]) => text.split(mark).join(value), html)
}

/**
 * Reads a page and fills in its marks.
 * @param name - file name in tools-suite/web without `.html`.
 * @returns the complete HTML.
 */
export async function renderPage(name: string): Promise<string> {
  return fillMarks(await fs.readFile(path.join(WEB, `${name}.html`), 'utf8'))
}

/** Addresses under /tools that are answered by a page of tools-suite/web. */
const PAGES: Record<string, string> = {
  '/tools/glb-viewer': 'glb-viewer',
  '/tools/animate': 'animate',
  '/tools/strip': 'strip',
  '/tools/studio': 'studio',
  '/tools/studio/index.html': 'studio',
  '/tools/godot': 'godot',
  '/tools/godot/index.html': 'godot',
}

/**
 * Answers requests for pages and files of tools-suite/web.
 * @param res - response.
 * @param p - decoded path without a slash at the end.
 * @returns false when the path is something else; the response is then untouched.
 */
export async function serveWeb(res: ServerResponse, p: string): Promise<boolean> {
  const page = PAGES[p]
  if (page !== undefined) {
    sendText(res, 200, await renderPage(page), 'text/html; charset=utf-8')
    return true
  }
  if (!p.startsWith('/tools/web/')) return false
  const file = path.resolve(WEB, p.slice('/tools/web/'.length))
  const known = path.dirname(file) === path.resolve(WEB) && /\.(?:js|css|svg)$/.test(file)
  const data = known ? await fs.readFile(file).catch(() => null) : null
  if (data === null) {
    sendJson(res, 404, { error: `not found: ${p}` })
    return true
  }
  res.writeHead(200, { 'content-type': mimeFor(file), 'cache-control': 'no-cache', 'content-length': data.length })
  res.end(data)
  return true
}
