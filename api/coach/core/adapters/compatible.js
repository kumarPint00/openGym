/* Any OpenAI-compatible endpoint: Ollama, LM Studio, vLLM, OpenRouter, a gateway of your own.
 * Same wire shape as openai.js; the base URL comes from configuration and the key is optional.
 * `max_tokens` rather than `max_completion_tokens` because that is the field every one of
 * those servers understands, except OpenAI's own reasoning models and Azure OpenAI, which want
 * the newer one (#869, openai.js wantsCompletionTokens). */
import {isOllamaLoopback,isOllamaCloudModel} from '../providers.js';
import { httpAdapter } from './http.js';
import { localOllamaUrl,invokeVitalOllama } from './vital-ollama.js';
import { chatCompletionsSpec, wantsCompletionTokens, isReasoningModel } from './openai.js';

// temperature 0: a plan diff wants determinism, and greedy decoding is also what grammar-
// constrained sampling on a local server handles fastest. A gateway that mounts the API under a
// path without a version (Open WebUI's /openai) is reached by the 404 fallback in http.js (#508).
// A gateway that refuses with a 400 that names nothing gets the compatibility ladder (#804).
export const compatibleSpec = chatCompletionsSpec('compatible', {
  maxTokensField: at => (wantsCompletionTokens(at) ? 'max_completion_tokens' : 'max_tokens'),
  // A reasoning model takes only its default temperature: not sent, rather than refused first.
  temperature: ({ model }) => (isReasoningModel(model) ? null : 0),
  versionlessFallback: true,
  compatLadder: true
});
const adapter=httpAdapter(compatibleSpec);
const compatibleInvoke=adapter.invoke.bind(adapter);
export default {...adapter,invoke(opts={}){
  const base=adapter.baseUrl(opts.cfg);
  if(isOllamaLoopback(base)&&isOllamaCloudModel(opts.model))return Promise.resolve({code:1,stderr:'Cloud model refused on local USB endpoint; choose an installed local model'});
  const nativeUrl=opts.vitalPlan===true?localOllamaUrl(base,opts.model,opts.env?.OPENAI_COMPAT_API_KEY):null;
  return nativeUrl?invokeVitalOllama(nativeUrl,opts):compatibleInvoke(opts)
}};
