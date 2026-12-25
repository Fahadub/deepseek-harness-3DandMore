/**
 * Additions to the main Web UI, injected into its index page:
 *  - entries of the application's own «المزيد / More / 更多» menu: Build Mode, 3D Assets,
 *    Animation Studio and Tools Hub; nothing floats over the chat, there is no second
 *    settings button and no text to speech;
 *  - their dialogs in Arabic, English and Chinese, following the page's language at once;
 *  - strict opt-in 3D Assets link (off by default) with a gallery: preview, animate, hide
 *    (the model skips hidden files), add to the message, delete.
 *
 * The script and its styles are plain files: web/chat.js, web/chat-modes.js, web/chat.css.
 */
import type { Context } from '@deepseek-ai/cordis'
import { BUILD_PROTOCOL_TEXT } from './lib/game-build-guide.ts'
import type {} from '@deepseek-ai/dsh-host-webserver'

export const name = 'tool-ui-inject'
export const inject = ['webServer']

const MARK = 'id="dsh-tools-inject"'
const INJECTED = `
<link rel="stylesheet" href="/tools/web/chat.css">
<script ${MARK}>window.__DSH_BUILD_PROTOCOL = ${JSON.stringify(BUILD_PROTOCOL_TEXT).replace(/</g, '\\u003c')}</script>
<script src="/tools/web/chat-modes.js" defer></script>
<script src="/tools/web/chat.js" defer></script>`

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.webServer.tapIndex((html: string) => {
    if (html.includes(MARK)) return html
    return html.replace('</body>', () => `${INJECTED}\n</body>`)
  }), 'tools-ui-inject: tapIndex')
}
