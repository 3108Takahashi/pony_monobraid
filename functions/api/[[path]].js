// Cloudflare Pages Function: handles all /api/* routes via src/worker.js
import worker from '../../src/worker.js';

export async function onRequest(context) {
  return worker.fetch(context.request, context.env, context);
}
