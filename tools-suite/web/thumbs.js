/**
 * Shows the moving pictures of models in the galleries. The harness ships the pictures of
 * its own models; for others the picture is drawn once in the browser (strip.js) and kept
 * by the server.
 */
const waiting = []
let busy = false

/**
 * The drawing part needs the import map of three.js. A page without one, such as the chat,
 * borrows the page of the viewer in a hidden frame.
 */
let drawer = null
function getDrawer() {
  drawer ??= import('/tools/web/strip.js').catch(() => new Promise((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;border:0'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.src = '/tools/strip'
    frame.onload = () => frame.contentWindow.strips.then(resolve, reject); document.body.append(frame)
  }))
  return drawer
}

async function work() {
  if (busy) return
  busy = true
  while (waiting.length > 0) {
    const job = waiting.shift()
    if (!job.el.isConnected) continue
    try {
      const { drawStrip } = await getDrawer()
      const blob = await drawStrip(job.file)
      put(job.el, URL.createObjectURL(blob))
      await fetch(job.thumb, { method: 'POST', headers: { 'content-type': 'image/webp' }, body: blob })
    } catch { /* a model that cannot be drawn keeps its symbol */ }
    await new Promise(resolve => setTimeout(resolve, 60))
  }
  busy = false
}

function put(el, src) {
  el.style.backgroundImage = `url("${src}")`
  el.classList.add('has')
}

const models = new WeakMap()
const eye = new IntersectionObserver((list) => {
  for (const { isIntersecting, target } of list) {
    if (!isIntersecting) continue
    eye.unobserve(target)
    void fill(target, models.get(target))
  }
}, { rootMargin: '240px' })

async function fill(el, model) {
  if (model.problem) return
  const thumb = `/tools/api/assets/thumb?abs=${encodeURIComponent(model.abs)}&v=${model.size}-${model.mtime ?? 0}`
  const r = await fetch(thumb).catch(() => null)
  if (r?.status === 200) { put(el, URL.createObjectURL(await r.blob())); return }
  // only GLB files that are not too heavy are drawn here; the others keep their symbol
  if (!/\.glb$/i.test(model.abs) || model.size > 90 * 1048576) return
  waiting.push({ el, file: model.file ?? `/tools/api/assets/file?abs=${encodeURIComponent(model.abs)}`, thumb }); void work()
}

/**
 * Shows the strip of a model in an element once the element comes into view.
 * @param {HTMLElement} el gets the class "has" and the strip as its background
 * @param {{ abs: string, size: number, mtime?: number, problem?: string, file?: string }} model
 *   an entry of the gallery; `file` is its address when it is not in an asset folder
 */
export function showThumb(el, model) {
  models.set(el, model); eye.observe(el)
}
