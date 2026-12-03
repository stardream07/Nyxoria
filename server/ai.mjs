// AI Art Director proxy. Runs on the server so API keys never reach the browser.
// Works with any OpenAI-compatible API (OpenAI, Azure-compatible gateways, local servers).
//
// Environment:
//   AI_API_KEY      required to enable AI features
//   AI_BASE_URL     default https://api.openai.com/v1
//   AI_TEXT_MODEL   required for text suggestions (e.g. the model id from your provider's models page)
//   AI_IMAGE_MODEL  default gpt-image-2; set to "none" to disable image generation

const MAX_BODY = 256 * 1024;

const SYSTEM = `You are the art director for an interactive fiction archive. Authors describe the feeling they want and you translate it into concrete, editable design settings.
Rules:
- Reply with a single JSON object only, matching the requested shape. No markdown.
- Colors are 6-digit hex like "#1a2b3c". Keep body text contrast at 4.5:1 or better against both background colors.
- Only use values from the allowed lists you are given. Never invent new keys.
- When quoting the story, copy words exactly from the provided paragraphs. Never invent story text.
- Paragraph numbers refer to the [n] labels in the provided text.
- Respect the content warnings; do not make violent or sexual imagery more graphic than the text.`;

const TASKS = {
  identity: `Return {"summary": string (one sentence describing the visual identity), "rationale": string, "theme": {"bg","gradientTo","text","accent","panel": hex, "headingFont": FONT, "bodyFont": FONT, "background": "solid"|"gradient", "divider": DIVIDER, "effect": EFFECT, "effectColor": hex, "effectIntensity": 0.2-1, "desaturate": 0-1}, "cover": {"style": "painted"|"engraved"|"minimal", "motif": MOTIF, "frame": "none"|"gilded"|"thorn"|"halo", "titleFont": FONT, "bg","bg2","ink","accent": hex, "subtitle": short string or ""}, "motif": MOTIF, "ambience": AMBIENCE, "motion": {"pageTransition": "none"|"fade"|"veil"|"page", "sceneFade": 0.6-3, "reveal": "fade"|"rise"|"blur"}, "chapterLayout": {"layout": "classic"|"wide"|"margins", "dropCap": boolean, "opening": "none"|"fade"|"veil"|"title-card", "ending": "none"|"seal"|"fade-out"|"quote"}, "coverPrompt": string (an image-generation prompt for the cover art, no text or lettering in the image)}`,
  scenes: `For each scene listed, return {"scenes": [{"chapterId": string, "scene": number, "note": string, "theme": {"bg","gradientTo","text","accent": hex, "effect": EFFECT, "effectColor": hex, "effectIntensity": 0.2-1, "desaturate": 0-1}}]}. Let the look evolve across the story when the brief asks for it.`,
  moments: `Pick 3 to 8 passages that deserve a visual moment. Return {"moments": [{"chapterId": string, "paragraph": number, "kind": "margin"|"illustration"|"mood"|"quote"|"audio", "trigger": "visible"|"reach"|"click"|"scene", "reason": string, "motif": MOTIF (margin), "caption": short string (margin/illustration), "quote": exact words copied from that paragraph (quote), "prompt": image prompt (illustration, no text in image), "mood": {"bg","gradientTo","text","accent": hex, "effect": EFFECT, "effectColor": hex, "desaturate": 0-1} (mood), "sound": AMBIENCE (audio)}]}. Prefer revelations, turning points, recurring images and quiet endings.`,
  covers: `Return {"concepts": [{"title": short name, "description": string, "prompt": image prompt with no lettering}]} with 3 distinct cover concepts.`,
  effect: `Turn the author's description of a particle effect into settings. Return {"summary": one short sentence, "effect": {"shape": SHAPE, "motion": MOTION, "speed": 0.2-3, "size": 2-40 (pixels), "density": 0.1-1, "colors": [1 to 3 hex], "glow": 0-1, "spin": 0-1, "wind": -1 (left) to 1 (right)}}. SHAPE and MOTION must come from the allowed "shapes" and "motions" lists.`,
};

TASKS.gloss = `Help a writer explain one word or phrase from their story to readers who may not know it. Return {"romanization": string (the usual Latin-letter reading, or "" if it is already in Latin letters), "gloss": one or two plain sentences under 300 characters saying what it means here, "related": [ids from the allowed "cabinet" list for entries that are related, or []]}. Say how the word is used; never claim it means exactly the same as an English word. If you are unsure, say so in the gloss.`;

/** Tasks that work from a short description, not the story, so no story text is sent. */
const NO_STORY = new Set(['effect', 'gloss']);

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Request too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const clip = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');

function storyText(chapters, budget = 24000) {
  let used = 0;
  const out = [];
  for (const ch of Array.isArray(chapters) ? chapters.slice(0, 40) : []) {
    out.push(`\n## Chapter ${clip(ch.id, 40)}: ${clip(ch.title, 120)}`);
    for (const [i, p] of (Array.isArray(ch.paragraphs) ? ch.paragraphs : []).entries()) {
      const scene = Array.isArray(ch.scenes) ? ch.scenes[i] : undefined;
      const line = `[${i}]${scene !== undefined ? ` (scene ${scene})` : ''} ${clip(p, 900)}`;
      if (used + line.length > budget) return out.join('\n') + '\n[text truncated]';
      used += line.length;
      out.push(line);
    }
  }
  return out.join('\n');
}

async function call(url, key, body, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await r.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: { message: text.slice(0, 300) } };
    }
    if (!r.ok) {
      const msg = data?.error?.message || `The AI service returned ${r.status}.`;
      throw Object.assign(new Error(msg), { status: r.status === 401 || r.status === 403 ? 502 : r.status === 429 ? 429 : 502 });
    }
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw Object.assign(new Error('The AI service took too long to answer.'), { status: 504 });
    throw e;
  } finally {
    clearTimeout(t);
  }
}

export function createAiHandler(env = process.env) {
  const key = env.AI_API_KEY || '';
  const base = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const textModel = env.AI_TEXT_MODEL || '';
  const imageModel = env.AI_IMAGE_MODEL === 'none' ? '' : env.AI_IMAGE_MODEL || 'gpt-image-2';
  let busy = 0;

  const status = () => ({
    text: Boolean(key && textModel),
    image: Boolean(key && imageModel),
    textModel: key && textModel ? textModel : null,
    imageModel: key && imageModel ? imageModel : null,
    provider: key ? new URL(base).host : null,
    missing: [!key && 'AI_API_KEY', key && !textModel && 'AI_TEXT_MODEL'].filter(Boolean),
  });

  return async function aiHandler(req, res, next) {
    const path = (req.url || '').split('?')[0];
    if (!path.startsWith('/api/ai/')) return next ? next() : json(res, 404, { error: 'Not found' });
    try {
      if (path === '/api/ai/status' && req.method === 'GET') return json(res, 200, status());
      if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
      if (busy >= 3) return json(res, 429, { error: 'The art director is busy. Try again in a moment.' });
      const body = await readBody(req);
      busy++;
      try {
        if (path === '/api/ai/direct') {
          if (!key || !textModel) return json(res, 503, { error: 'No AI text service is configured on this server.', ...status() });
          const task = TASKS[body.task] ? body.task : null;
          if (!task) return json(res, 400, { error: 'Unknown task.' });
          const s = body.story || {};
          const user = NO_STORY.has(task) ? [
            `Task: ${task}`,
            TASKS[task],
            `Allowed values: ${JSON.stringify(body.allowed || {})}`,
            `Author's description: ${clip(body.brief, 600) || '(none given)'}`,
          ].join('\n') : [
            `Task: ${task}`,
            TASKS[task],
            `Allowed values: ${JSON.stringify(body.allowed || {})}`,
            `Author's brief: ${clip(body.brief, 2000) || '(none given: infer from the story)'}`,
            `Story: ${clip(s.title, 200)} | rating ${clip(s.rating, 20)} | fandoms ${clip((s.fandoms || []).join(', '), 400)} | tags ${clip((s.tags || []).join(', '), 600)} | warnings ${clip((s.warnings || []).join(', '), 300)}`,
            `Summary: ${clip(s.summary, 1300)}`,
            body.scenes ? `Scenes to style: ${clip(JSON.stringify(body.scenes), 3000)}` : '',
            `Text:${storyText(body.chapters)}`,
          ].join('\n');
          const data = await call(
            `${base}/chat/completions`,
            key,
            { model: textModel, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] },
            90000,
          );
          const content = data?.choices?.[0]?.message?.content;
          let parsed;
          try {
            parsed = JSON.parse(content);
          } catch {
            return json(res, 502, { error: 'The AI answered, but not with usable JSON. Try regenerating.' });
          }
          return json(res, 200, { result: parsed, model: textModel });
        }
        if (path === '/api/ai/image') {
          if (!key || !imageModel) return json(res, 503, { error: 'No image generation service is configured on this server.', ...status() });
          const prompt = clip(body.prompt, 4000).trim();
          if (!prompt) return json(res, 400, { error: 'An image prompt is required.' });
          const size = ['1024x1024', '1536x1024', '1024x1536'].includes(body.size) ? body.size : '1536x1024';
          const data = await call(`${base}/images/generations`, key, { model: imageModel, prompt, size, n: 1 }, 180000);
          const item = data?.data?.[0];
          if (item?.b64_json) return json(res, 200, { dataUrl: `data:image/png;base64,${item.b64_json}`, model: imageModel });
          if (item?.url) {
            const r = await fetch(item.url);
            const buf = Buffer.from(await r.arrayBuffer());
            return json(res, 200, { dataUrl: `data:${r.headers.get('content-type') || 'image/png'};base64,${buf.toString('base64')}`, model: imageModel });
          }
          return json(res, 502, { error: 'The image service did not return an image.' });
        }
        return json(res, 404, { error: 'Not found' });
      } finally {
        busy--;
      }
    } catch (e) {
      return json(res, e.status || 500, { error: e.message || 'Something went wrong.' });
    }
  };
}
