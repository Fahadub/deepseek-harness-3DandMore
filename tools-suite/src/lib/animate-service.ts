/**
 * The one animation queue of the server process, shared by the agent's tool and the pages.
 */
import path from 'node:path'
import { AnimateQueue, defaultParallel } from './animate-jobs.ts'
import { toolsHome } from './util.ts'
import { blenderStatus } from '../tool-blender.ts'

let queue: AnimateQueue | null = null

/**
 * The shared queue, made on first use.
 * @returns the queue of this process.
 */
export function animateQueue(): AnimateQueue {
  queue ??= new AnimateQueue({
    store: path.join(toolsHome(), 'animations.json'),
    parallel: defaultParallel(),
    findBlender: async () => (await blenderStatus()).path,
  })
  return queue
}

/** Stops running jobs and forgets the queue; called when the plugin is unloaded. */
export function closeAnimateQueue(): void {
  queue?.dispose()
  queue = null
}

/**
 * Folder for animated models.
 * @param workspaceRoot - open workspace, or null when there is none.
 * @returns assets/3d/animated in the workspace, otherwise `animated` in the tools folder.
 */
export function animatedFolder(workspaceRoot: string | null): string {
  return workspaceRoot === null ? path.join(toolsHome(), 'animated') : path.join(workspaceRoot, 'assets', '3d', 'animated')
}
