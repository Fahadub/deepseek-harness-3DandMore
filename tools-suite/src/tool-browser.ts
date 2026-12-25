/**
 * tool-browser.ts — Web automation tools (Browser Use pattern).
 * Uses the system Chrome/Edge headless (already installed).
 * Tools: web_scrape (fetch page content), web_fill (submit form),
 * web_search (search and extract results), web_screenshot (capture page).
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'tool-browser'
export const inject = ['tools']

function browserExe(): string {
  const cands = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ]
  for (const c of cands) {
    try { require('node:fs').accessSync(c); return c } catch { }
  }
  throw new Error('No headless-capable browser found (Chrome/Edge)')
}

/** OS-gated tool helper — returns error message if OS doesn't match */
function osGate(required: NodeJS.Platform, toolName: string): string | null {
  if (process.platform !== required) {
    const osName: Record<string, string> = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' }
    return `${toolName} يتطلب ${osName[required] ?? required} — نظامك الحالي ${osName[process.platform] ?? process.platform}`
  }
  return null
}

export function apply(ctx: Context): void {
  // ── Web Scrape: fetch page content as text ──
  ctx.tools.register(defineTool({
    name: 'web_scrape',
    description: 'Fetch a web page and extract its text content (headless). Returns readable text — useful for data extraction, research, documentation reading.',
    parameters: {
      url: { type: 'string', required: true, description: 'URL to fetch (must start with http/https)' },
      timeout: { type: 'string', description: 'Timeout in seconds (default 15)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const url = String(args.url)
      if (!/^https?:\/\//.test(url)) throw new Error('URL must start with http:// or https://')
      const timeoutMs = (Number(args.timeout) || 15) * 1000
      // Use fetch API (Node 18+)
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const resp = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'Mozilla/5.0' } })
        const html = await resp.text()
        // Basic HTML to text (strip tags)
        const text = html
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/p>/gi, '\n\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s{3,}/g, '  ')
          .trim()
        return { ok: true, url, status: resp.status, text: text.slice(0, 20000), length: text.length }
      } finally { clearTimeout(timer) }
    },
  }))

  // ── Web Search: search and extract top results ──
  ctx.tools.register(defineTool({
    name: 'web_search',
    description: 'Search the web and extract top results (title + URL + snippet). Uses DuckDuckGo HTML (no API key needed). Returns up to 10 results.',
    parameters: {
      query: { type: 'string', required: true, description: 'Search query' },
      max_results: { type: 'string', description: 'Max results (default 10)' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const q = encodeURIComponent(String(args.query))
      const url = `https://html.duckduckgo.com/html/?q=${q}`
      const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) })
      const html = await resp.text()
      // Extract results
      const results: Array<{ title: string, url: string, snippet: string }> = []
      const regex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g
      const snippetRegex = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g
      const snippets: string[] = []
      let sm
      while ((sm = snippetRegex.exec(html)) && snippets.length < 15) {
        snippets.push(sm[1].replace(/<[^>]+>/g, '').trim())
      }
      let m
      const max = Number(args.max_results) || 10
      while ((m = regex.exec(html)) && results.length < max) {
        results.push({
          title: m[2].replace(/<[^>]+>/g, '').trim(),
          url: m[1].replace(/&amp;/g, '&'),
          snippet: snippets[results.length] ?? '',
        })
      }
      return { ok: true, query: args.query, results, count: results.length }
    },
  }))

  // ── Web Fill: submit a form (POST) ──
  ctx.tools.register(defineTool({
    name: 'web_fill',
    description: 'Submit data to a web form (POST request). Useful for API testing, form automation, data submission.',
    parameters: {
      url: { type: 'string', required: true, description: 'Form action URL' },
      method: { type: 'string', description: 'HTTP method (default POST)' },
      data: { type: 'string', required: true, description: 'JSON string of form data to submit' },
      headers: { type: 'string', description: 'JSON string of extra headers' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const url = String(args.url)
      const method = String(args.method || 'POST').toUpperCase()
      let data: Record<string, unknown>
      try { data = JSON.parse(String(args.data)) } catch { throw new Error('data must be valid JSON') }
      let extraHeaders: Record<string, string> = {}
      if (args.headers) {
        try { extraHeaders = JSON.parse(String(args.headers)) } catch { throw new Error('headers must be valid JSON') }
      }
      const resp = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', ...extraHeaders },
        body: method === 'GET' ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(15000),
      })
      const text = await resp.text()
      return { ok: resp.ok, status: resp.status, response: text.slice(0, 10000) }
    },
  }))

  // ── macOS Tool (OS-gated — auto-disables on Windows/Linux) ──
  ctx.tools.register(defineTool({
    name: 'macos_control',
    description: 'Control macOS desktop apps (Finder, Mail, Notes). REQUIRES macOS — automatically disabled on Windows/Linux with a clear message.',
    parameters: {
      action: { type: 'string', required: true, description: 'open_finder, open_mail, open_notes' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => [{ type: 'text', text: JSON.stringify(v) }] },
    async execute(args) {
      const gate = osGate('darwin', 'macos_control')
      if (gate) return { ok: false, error: gate, platform: process.platform }
      // macOS implementation (only runs on darwin)
      const actions: Record<string, string[]> = {
        open_finder: ['open', '-a', 'Finder'],
        open_mail: ['open', '-a', 'Mail'],
        open_notes: ['open', '-a', 'Notes'],
      }
      const cmd = actions[String(args.action)]
      if (!cmd) throw new Error(`Unknown action: ${args.action}`)
      const child = spawn(cmd[0], cmd.slice(1), { detached: true, stdio: 'ignore' })
      child.unref()
      return { ok: true, action: args.action, platform: 'darwin' }
    },
  }))
}
