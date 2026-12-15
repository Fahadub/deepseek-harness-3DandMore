import { UserQuestionError } from '@deepseek-ai/dsh-user-questions';
import { z } from 'zod';
import { NativeError } from "./native-client.js";
/** Native identity admission occurs before any application observation or input. */
export const ApplicationAuthorizationResult = z.object({
    id: z.string().regex(/^[a-f0-9]{64}$/).transform(value => value),
    name: z.string(), executablePath: z.string().min(1), persistable: z.boolean(),
});
/** Owns application consent and cancels operations when saved access is removed. */
export class ApplicationAccess {
    ctx;
    options;
    clients = new Map();
    rejected = new Map();
    active = new Set();
    selections = new WeakMap();
    lifetime = new AbortController();
    mutationTail = Promise.resolve();
    disposal;
    /** @param ctx Host context owning this provider. @param options Live saved grants and profile persistence. */
    constructor(ctx, options) {
        this.ctx = ctx;
        this.options = options;
        ctx.on('loader/volatile-update', () => { this.reconcile(); });
        ctx.effect(() => () => this.dispose(), 'cua-application-access.dispose');
    }
    /**
     * Cancel consent waits and join owned operations.
     * @returns Completion after consent waits and active operations settle.
     */
    dispose() {
        return this.disposal ??= (async () => {
            this.lifetime.abort();
            await Promise.allSettled([this.mutationTail, ...[...this.active].map(operation => operation.done.promise)]);
            this.clients.clear();
            this.rejected.clear();
        })();
    }
    /**
     * Obtain consent for a freshly selected native handle. Free text never grants access.
     * @param agent Exact live task requesting access.
     * @param client Helper that issued the handle.
     * @param handle Helper handle for a running instance or an approved pending launch.
     * @param identity Native executable/signing identity.
     * @param signal Calling tool lifetime.
     * @returns Completion after consent; refusals reject before launch, AX, screenshots, or input.
     */
    async select(agent, client, handle, identity, signal) {
        await this.withOperation(agent, client, identity, signal, signal => this.selectInOrder(agent, identity.id, async () => {
            signal.throwIfAborted();
            const existing = this.clients.get(client)?.handles.get(handle);
            if (!client.disposed && existing && this.permitted(existing))
                return;
            const saved = identity.persistable && this.options.grants().some(grant => grant.id === identity.id);
            let scope = 'persistent';
            if (!saved && this.rejected.get(agent)?.has(identity.id))
                throw this.denied(identity);
            if (client.disposed)
                throw new NativeError('NATIVE_CLOSED', 'Helper is closed; acquire fresh application handles');
            if (!saved) {
                const questions = this.ctx.get('userQuestions');
                if (!questions)
                    throw new NativeError('APP_APPROVAL_UNAVAILABLE', 'No human answerer is available for application access');
                const options = [{ label: 'Allow for this task' }, { label: 'Deny' }];
                if (identity.persistable && this.options.save)
                    options.push({ label: 'Always allow' });
                let result;
                try {
                    result = await questions.ask({ agent, signal, questions: [{ id: 'cua-app-access',
                                question: `Allow Computer Use to launch if needed, read, capture, and control ${identity.name}?`,
                                detail: `Application: ${identity.executablePath}\nTask access applies to the selected application instance, including its launch if needed. macOS permissions and approval of sensitive actions remain separate. Saved access can be revoked by removing its allowedApps entry from this provider configuration. Task access ends with the task.`, options }] });
                }
                catch (error) {
                    if (error instanceof UserQuestionError && error.code === 'ASK_CANCELLED') {
                        this.invalidate(identity.id, agent);
                        throw this.denied(identity);
                    }
                    if (error instanceof UserQuestionError && error.code === 'DELEGATED_CALLER') {
                        throw new NativeError('APP_APPROVAL_UNAVAILABLE', 'Application approval is unavailable in delegated tasks; ask the main task to perform this operation');
                    }
                    throw error;
                }
                signal.throwIfAborted();
                const answer = result.answers.find(answer => answer.id === 'cua-app-access');
                const chosen = answer && !answer.custom?.trim() && answer.selected.length === 1 ? answer.selected[0] : undefined;
                if (chosen === 'Allow for this task')
                    scope = 'task';
                else if (chosen === 'Always allow' && identity.persistable && this.options.save) {
                    const { persistable: _persistable, ...grant } = identity;
                    await this.persist((grants) => {
                        signal.throwIfAborted();
                        return [...grants.filter(item => item.id !== identity.id), grant];
                    });
                }
                else {
                    this.invalidate(identity.id, agent);
                    throw this.denied(identity);
                }
            }
            signal.throwIfAborted();
            // The awaited user decision can outlive the helper, so re-read its live getter.
            // oxlint-disable-next-line typescript/no-unnecessary-condition
            if (client.disposed)
                throw new NativeError('NATIVE_CLOSED', 'Helper is closed; acquire fresh application handles');
            const state = this.clients.get(client) ?? { agent, handles: new Map() };
            const { persistable: _persistable, ...grant } = identity;
            for (const [previous, previousState] of this.clients)
                if (previousState.agent === agent && previous !== client) {
                    for (const selected of previousState.handles.values())
                        selected.lifetime.abort();
                    this.clients.delete(previous);
                }
            state.handles.set(handle, { identity: grant, scope, lifetime: new AbortController() });
            this.clients.set(client, state);
            this.rejected.get(agent)?.delete(identity.id);
        }));
    }
    /**
     * Enforce live consent at the operation that dispatches native work.
     * @param client Helper owning the application handle.
     * @param handle Selected application.
     * @param signal Calling tool lifetime.
     * @param dispatch One native operation, with revocation cancellation.
     * @returns The native result, with no implicit retry after consent or cancellation.
     */
    async run(client, handle, signal, dispatch) {
        const state = this.clients.get(client);
        const selected = state?.handles.get(handle);
        if (!state || !selected)
            throw new NativeError('APP_ACCESS_REQUIRED', 'Select the application with getApp and obtain user consent before reading or controlling it');
        if (!this.permitted(selected)) {
            if (!selected.lifetime.signal.aborted)
                this.invalidate(selected.identity.id, state.agent);
            throw new NativeError('APP_ACCESS_REVOKED', 'Application access was revoked; stop using this application');
        }
        if (client.disposed)
            throw new NativeError('NATIVE_CLOSED', 'Helper is closed; acquire fresh application handles');
        return this.withOperation(state.agent, client, selected.identity, AbortSignal.any([signal, selected.lifetime.signal]), dispatch);
    }
    async selectInOrder(agent, id, select) {
        const selections = this.selections.get(agent) ?? new Map();
        this.selections.set(agent, selections);
        const operation = (selections.get(id) ?? Promise.resolve()).then(select, select);
        selections.set(id, operation);
        try {
            await operation;
        }
        finally {
            if (selections.get(id) === operation)
                selections.delete(id);
        }
    }
    async withOperation(agent, client, identity, signal, dispatch) {
        const operation = { agent, client, identity, controller: new AbortController(), done: Promise.withResolvers() };
        this.active.add(operation);
        const lifetime = AbortSignal.any([signal, this.lifetime.signal, operation.controller.signal]);
        try {
            lifetime.throwIfAborted();
            const result = await dispatch(lifetime);
            lifetime.throwIfAborted();
            return result;
        }
        finally {
            this.active.delete(operation);
            operation.done.resolve();
        }
    }
    /**
     * Forget the disposed task's transient decisions and selected handles.
     * @param agent Disposed task whose transient decisions are released.
     */
    forget(agent) {
        for (const [client, state] of this.clients)
            if (state.agent === agent)
                this.clients.delete(client);
        this.rejected.delete(agent);
    }
    permitted(selection) {
        return !selection.lifetime.signal.aborted
            && (selection.scope === 'task' || this.options.grants().some(grant => grant.id === selection.identity.id));
    }
    denied(identity) {
        return new NativeError('APP_ACCESS_DENIED', `The user denied access to ${identity.name}. Do not retry or use another tool to bypass this decision.`);
    }
    reject(agent, identity) {
        const rejected = this.rejected.get(agent) ?? new Map();
        rejected.set(identity.id, { id: identity.id, name: identity.name, executablePath: identity.executablePath });
        this.rejected.set(agent, rejected);
    }
    invalidate(id, agent) {
        const clients = new Set();
        for (const [client, state] of this.clients)
            for (const selection of state.handles.values())
                if (selection.identity.id === id
                    && (agent === undefined || state.agent === agent)) {
                    selection.lifetime.abort(new NativeError('APP_ACCESS_REVOKED', 'Application access was revoked; stop using this application'));
                    this.reject(state.agent, selection.identity);
                    clients.add(client);
                }
        for (const operation of this.active)
            if (operation.identity.id === id && (agent === undefined || operation.agent === agent)) {
                this.reject(operation.agent, operation.identity);
                operation.controller.abort(this.denied(operation.identity));
                clients.add(operation.client);
            }
        for (const client of clients)
            client.invalidate();
    }
    reconcile() {
        for (const state of this.clients.values())
            for (const selection of state.handles.values()) {
                if (!selection.lifetime.signal.aborted && !this.permitted(selection))
                    this.invalidate(selection.identity.id);
            }
    }
    persist(update) {
        return this.mutate(async () => {
            const save = this.options.save;
            if (!save)
                throw new Error('Application permissions cannot be saved in this composition');
            await save(update(this.options.grants()));
        });
    }
    mutate(mutate) {
        const perform = async () => { this.lifetime.signal.throwIfAborted(); await mutate(); };
        const operation = this.mutationTail.then(perform, perform);
        this.mutationTail = operation;
        return operation;
    }
}
//# sourceMappingURL=application-access.js.map