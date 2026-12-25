/**
 * The Tools Hub page, served at /tools. Its parts are plain files in tools-suite/web:
 * hub.html, hub.css, the dictionary hub-texts.js and the scripts hub.js, hub-project.js,
 * hub-care.js, hub-models.js, hub-arsenal.js, hub-guide.js and hub-palette.js.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fillMarks, WEB } from './lib/web-pages.ts'

interface WorkspaceLike { id: string; path: string; title?: string }

/**
 * Builds the page.
 * @param workspaces - registered workspaces; the page starts with this list.
 * @returns the complete HTML.
 */
export function renderHubPage(workspaces: WorkspaceLike[]): string {
  const list = JSON.stringify(workspaces).replace(/</g, '\\u003c')
  return fillMarks(readFileSync(path.join(WEB, 'hub.html'), 'utf8')).replace('/*WORKSPACES*/', () => list)
}
