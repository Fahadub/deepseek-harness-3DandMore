import z from '@deepseek-ai/schemastery';
import { DeepSeekFetchApiProvider } from "./fetch.js";
import { DEEPSEEK_DEFAULT_COUNT, DEEPSEEK_WEB_API_BASE_URL, DeepSeekSearchApiProvider } from "./search.js";
import { deepSeekWebAuth } from "./transport.js";
export { DEEPSEEK_FETCH_API_PROVIDER_ID, DeepSeekFetchApiProvider } from "./fetch.js";
export { DEEPSEEK_DEFAULT_COUNT, DEEPSEEK_SEARCH_API_PROVIDER_ID, DEEPSEEK_WEB_API_BASE_URL, DeepSeekSearchApiProvider, mapSearchResponse, } from "./search.js";
/** Cordis plugin name used by loader diagnostics. */
export const name = 'web-deepseek-api';
/** The web seam both providers register into. */
export const inject = ['web'];
export const Config = z.object({
    apiKey: z.string().role('secret').volatile(),
    apiKeyEnv: z.string().role('credential-ref').default('DEEPSEEK_API_KEY').volatile(),
    baseURL: z.string().default(DEEPSEEK_WEB_API_BASE_URL).volatile(),
    count: z.number().step(1).min(1).max(50).default(DEEPSEEK_DEFAULT_COUNT).volatile(),
    sendOriginalQuestion: z.boolean().default(true).volatile(),
});
/**
 * Read the text of the latest human prompt, the question that triggered the
 * current turn. Injected user-role context carries another source kind.
 * @param session - the initiating Session, when the search runs inside one.
 * @returns the prompt's joined text blocks, or undefined without a prompt.
 */
function latestUserQuestion(session) {
    const prompt = session?.deriveMessages().findLast(message => message.role === 'user' && message.source.kind === 'user');
    if (prompt === undefined)
        return undefined;
    return prompt.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n');
}
/**
 * Register the Search API and Fetch API providers over one live settings section.
 * @param ctx - plugin context owning both registrations.
 * @param config - live settings, read once per operation.
 */
export function apply(ctx, config) {
    const auth = () => deepSeekWebAuth(ctx, { apiKey: config.apiKey.get(), apiKeyEnv: config.apiKeyEnv.get() });
    ctx.web.registerSearchProvider(new DeepSeekSearchApiProvider(() => ({
        ...auth(),
        baseURL: config.baseURL.get(),
        count: config.count.get(),
        ...config.sendOriginalQuestion.get() ? {
            originalQuestion: () => latestUserQuestion(ctx.get('agents')?.currentInitiator()?.session),
        } : {},
    })));
    ctx.web.registerFetchProvider(new DeepSeekFetchApiProvider(() => ({ ...auth(), baseURL: config.baseURL.get() })));
}
//# sourceMappingURL=index.js.map