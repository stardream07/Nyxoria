// Test helpers for AI features without a real key.
// - startUpstream(): a fake OpenAI-compatible server, to test server/ai.mjs end to end.
// - routeAi(page): answers /api/ai/* inside the browser, so pages behave as if a service were configured.
import { createServer } from 'node:http';

/** `reply(userMessage, requestBody)` returns the JSON object the "model" answers with. */
export async function startUpstream(reply) {
  const calls = [];
  const srv = createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const body = JSON.parse(raw || '{}');
    calls.push({ url: req.url, body });
    const user = body.messages?.find((m) => m.role === 'user')?.content ?? '';
    const out = await reply(user, body);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  return { url: `http://127.0.0.1:${port}/v1`, calls, close: () => new Promise((r) => srv.close(r)) };
}

/**
 * `direct(body)` returns the model result for a /api/ai/direct request,
 * or `{ status, error }` to simulate a failure. Returns the list of request bodies seen.
 */
export async function routeAi(page, { direct, status = {} }) {
  const requests = [];
  await page.route('**/api/ai/status', (r) =>
    r.fulfill({ json: { text: true, image: false, textModel: 'mock-model', imageModel: null, provider: 'mock.test', missing: [], ...status } }),
  );
  await page.route('**/api/ai/direct', async (r) => {
    const body = r.request().postDataJSON();
    requests.push(body);
    const out = await direct(body);
    if (out && typeof out.status === 'number') return r.fulfill({ status: out.status, json: { error: out.error } });
    return r.fulfill({ json: { result: out, model: 'mock-model' } });
  });
  return requests;
}
