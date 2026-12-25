/**
 * Lets a scene come alive: one model is the hero and is steered by the player, others wander
 * about. Used by the JS Studio and by the pages it exports.
 *
 * Keys: W A S D or arrows walk, Shift runs, Space jumps, E greets, F strikes, X dances. Keys
 * are read by their place, so they work with an Arabic keyboard too. On a touch screen the
 * left half steers and the right half turns the camera.
 */
import * as THREE from 'three'

/** Plays named clips of one model and changes softly between them. */
export class Actor {
  constructor(root, clips) {
    this.root = root; this.mixer = new THREE.AnimationMixer(root); this.actions = new Map(); this.now = null; this.name = ''
    for (const c of clips) { const name = c.name.split(/[:|/]/).pop().toLowerCase(); if (!this.actions.has(name)) this.actions.set(name, this.mixer.clipAction(c)) }
    this.mixer.addEventListener('finished', () => { this.busy = false })
  }
  /** The first of the names that the model has. */
  has(...names) { return names.find(n => this.actions.has(n)) }
  play(name, fade = 0.2, once = false) {
    const next = this.actions.get(name); if (!next || next === this.now && !once) return
    next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = once; next.fadeIn(fade).play(); if (this.now && this.now !== next) this.now.fadeOut(fade); this.now = next; this.name = name; this.busy = once
  }
  speed(v) { if (this.now) this.now.timeScale = v }
  stop() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root) }
}

const turnTo = (from, to, k) => from + ((((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k

/** Pushes a round body out of the boxes it touches; returns the height of the floor under it. */
function collide(p, radius, feet, boxes) {
  let floor = 0
  for (const b of boxes) {
    const x = THREE.MathUtils.clamp(p.x, b.min.x, b.max.x), z = THREE.MathUtils.clamp(p.z, b.min.z, b.max.z), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz)
    if (d >= radius) continue
    if (feet >= b.max.y - 0.35 * radius * 2) { floor = Math.max(floor, b.max.y); continue }
    if (feet + radius * 3 < b.min.y) continue
    if (d > 1e-5) { p.x += dx / d * (radius - d); p.z += dz / d * (radius - d) }
    else { const out = [[p.x - b.min.x, -1, 0], [b.max.x - p.x, 1, 0], [p.z - b.min.z, 0, -1], [b.max.z - p.z, 0, 1]].sort((m, n) => m[0] - n[0])[0]; p.x += out[1] * (out[0] + radius); p.z += out[2] * (out[0] + radius) }
  }
  return floor
}

/**
 * Gives the player control over a model.
 * @param {object} o camera, dom (element that receives the pointer), root (the hero; looks along +Z), clips, height in metres, boxes (THREE.Box3 of solid things)
 */
export function createPlayer({ camera, dom, root, clips, height, boxes }) {
  const actor = new Actor(root, clips), keys = new Set(), radius = Math.max(0.12, height * 0.2), v = new THREE.Vector3(), look = new THREE.Vector3()
  const view = { yaw: root.rotation.y + Math.PI, pitch: 0.24, dist: height * 2.9 }, stick = { x: 0, y: 0, id: null, sx: 0, sy: 0 }, drag = { id: null, x: 0, y: 0 }
  const idle = actor.has('idle', 'hover', 'swim', 'float'), walk = actor.has('walk', 'trot', 'slither', 'swim', 'hover'), run = actor.has('run', 'trot', 'gallop') ?? walk
  let speed = 0, up = 0, air = false, first = true
  if (idle ?? walk) actor.play(idle ?? walk, 0)
  const act = (...names) => { const n = actor.has(...names); if (n && !air) actor.play(n, 0.12, true) }
  const down = (e) => { if (/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName ?? '')) return; if (/^(Key[WASD]|Arrow|Space|Shift)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyE') act('wave', 'look', 'talk'); if (e.code === 'KeyF') act('attack', 'peck', 'work', 'hit'); if (e.code === 'KeyX') act('dance', 'cheer', 'wingflap') }
  const rise = e => keys.delete(e.code), blur = () => keys.clear()
  const press = (e) => { if (e.pointerType === 'touch' && e.clientX < innerWidth / 2 && stick.id === null) Object.assign(stick, { id: e.pointerId, sx: e.clientX, sy: e.clientY }); else Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY }); dom.setPointerCapture?.(e.pointerId) }
  const move = (e) => { if (e.pointerId === stick.id) { stick.x = THREE.MathUtils.clamp((e.clientX - stick.sx) / 56, -1, 1); stick.y = THREE.MathUtils.clamp((e.clientY - stick.sy) / 56, -1, 1) } else if (e.pointerId === drag.id) { view.yaw -= (e.clientX - drag.x) * 0.006; view.pitch = THREE.MathUtils.clamp(view.pitch + (e.clientY - drag.y) * 0.005, -0.1, 1.2); drag.x = e.clientX; drag.y = e.clientY } }
  const lift = (e) => { if (e.pointerId === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 }); if (e.pointerId === drag.id) drag.id = null }
  const wheel = (e) => { e.preventDefault(); view.dist = THREE.MathUtils.clamp(view.dist * Math.exp(e.deltaY * 0.001), height * 1.3, height * 9) }
  addEventListener('keydown', down); addEventListener('keyup', rise); addEventListener('blur', blur); dom.addEventListener('pointerdown', press); dom.addEventListener('pointermove', move); dom.addEventListener('pointerup', lift); dom.addEventListener('pointercancel', lift); dom.addEventListener('wheel', wheel, { passive: false })
  const held = (...codes) => codes.some(c => keys.has(c)) ? 1 : 0
  return {
    actor, view, keys,
    update(dt) {
      let x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + stick.x, z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp') + stick.y; const size = Math.min(1, Math.hypot(x, z)), fast = held('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.95
      const top = (fast ? 2.5 : 0.85) * height * size; speed += (top - speed) * (1 - Math.exp(-dt * 9)); if (speed < 0.02 * height && size === 0) speed = 0
      if (size > 0.05) { const to = view.yaw + Math.atan2(x, z); root.rotation.y = turnTo(root.rotation.y, to, 1 - Math.exp(-dt * 11)) }
      v.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)); root.position.addScaledVector(v, speed * dt)
      const floor = collide(root.position, radius, root.position.y, boxes)
      if (!air && held('Space')) { air = true; up = Math.sqrt(2 * 9.8 * height * 0.42); actor.play(actor.has('jump') ?? run ?? idle, 0.08, !!actor.has('jump')) }
      if (!air && root.position.y > floor + 0.02) { air = true; up = 0 }
      if (air) { up -= 9.8 * 1.35 * dt; root.position.y += up * dt; if (up <= 0 && root.position.y <= floor) { root.position.y = floor; air = false; actor.busy = false } }
      if (!air && !actor.busy) { const name = speed < 0.12 * height ? idle ?? walk : speed > 1.5 * height ? run : walk; if (name) actor.play(name, 0.22); if (name === walk) actor.speed(THREE.MathUtils.clamp(speed / (0.8 * height), 0.6, 1.7)); else if (name === run) actor.speed(THREE.MathUtils.clamp(speed / (2.3 * height), 0.7, 1.4)) }
      actor.mixer.update(dt)
      look.lerp(v.copy(root.position).setY(root.position.y + height * 0.82), first ? 1 : 1 - Math.exp(-dt * 10))
      if (drag.id === null && size > 0.2) view.yaw = turnTo(view.yaw, root.rotation.y + Math.PI, 1 - Math.exp(-dt * 0.9))
      v.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch)).multiplyScalar(view.dist).add(look); v.y = Math.max(0.15, v.y)
      camera.position.lerp(v, first ? 1 : 1 - Math.exp(-dt * 8)); camera.lookAt(look); first = false
    },
    dispose() { removeEventListener('keydown', down); removeEventListener('keyup', rise); removeEventListener('blur', blur); dom.removeEventListener('pointerdown', press); dom.removeEventListener('pointermove', move); dom.removeEventListener('pointerup', lift); dom.removeEventListener('pointercancel', lift); dom.removeEventListener('wheel', wheel); actor.stop() },
  }
}

/**
 * A model that strolls around its place: it walks to a point nearby, rests, and goes on.
 * @param {object} o root, clips, height, boxes, reach (metres), seed
 */
export function createWanderer({ root, clips, height, boxes, reach = 6, seed = 1 }) {
  const actor = new Actor(root, clips), home = root.position.clone(), goal = home.clone(), walk = actor.has('walk', 'trot', 'slither', 'swim', 'hover'), idle = actor.has('idle', 'hover', 'swim', 'float') ?? walk, extras = ['look', 'eat', 'peck', 'talk', 'work', 'wave'].filter(n => actor.has(n))
  let state = seed * 9301 + 49297, wait = 0; const random = () => { state = (state * 9301 + 49297) % 233280; return state / 233280 }
  if (idle) actor.play(idle, 0); wait = random() * 2
  return {
    actor,
    update(dt) {
      actor.mixer.update(dt); if (!walk) return
      if (wait > 0) { wait -= dt; if (wait <= 0) { const a = random() * Math.PI * 2, r = (0.35 + 0.65 * random()) * reach; goal.set(home.x + Math.sin(a) * r, 0, home.z + Math.cos(a) * r); actor.play(walk, 0.3) } return }
      const dx = goal.x - root.position.x, dz = goal.z - root.position.z, far = Math.hypot(dx, dz)
      if (far < height * 0.3) { wait = 1.5 + random() * 3.5; const extra = extras.length && random() < 0.6 ? extras[Math.floor(random() * extras.length)] : idle; if (extra) actor.play(extra, 0.3); return }
      root.rotation.y = turnTo(root.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 3.2)); const step = 0.62 * height * dt, x = root.position.x, z = root.position.z
      root.position.x += Math.sin(root.rotation.y) * step; root.position.z += Math.cos(root.rotation.y) * step; collide(root.position, Math.max(0.1, height * 0.2), root.position.y, boxes)
      if (Math.hypot(root.position.x - x, root.position.z - z) < step * 0.25) wait = 0.4 // something is in the way: another point is chosen
    },
    dispose() { actor.stop() },
  }
}
