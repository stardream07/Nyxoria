// WCAG contrast check for Nyxoria's own pages (story palettes belong to their authors and are skipped).
// Text colour and opacity are composited over every background layer between the element and the page.
export async function contrastFailures(page, { limit = 12 } = {}) {
  return page.evaluate((limit) => {
    const SKIP = '.room, .cv, .lp, .book, .stage-frame, .stage-cover, .rating, .spoiler, .fx, svg, .threshold__books, .drift-book, [aria-hidden="true"], .sr-only, .swatches, .scene-sugs__swatch, .preset, .pair, .plate-btn, .image-picker__thumb, .librarian, .toasts, [disabled], :disabled, .is-unavailable';
    const parse = (c) => {
      if (!c || c === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      let m = c.match(/^rgba?\(([^)]+)\)/);
      if (m) {
        const n = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
      }
      m = c.match(/^color\(srgb ([^)]+)\)/);
      if (m) {
        const n = m[1].split(/[\s/]+/).filter(Boolean).map(Number);
        return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n[3] ?? 1 };
      }
      return null;
    };
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const lum = (c) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    // A gradient layer counts as the average of its colour stops.
    const layerOf = (cs) => {
      const img = cs.backgroundImage;
      if (img && img !== 'none') {
        if (/url\(/.test(img)) return 'image';
        const stops = [...img.matchAll(/(rgba?\([^)]+\)|color\(srgb [^)]+\))/g)].map((m) => parse(m[1])).filter(Boolean);
        if (stops.length) {
          const avg = stops.reduce((s, c) => ({ r: s.r + c.r, g: s.g + c.g, b: s.b + c.b, a: s.a + c.a }), { r: 0, g: 0, b: 0, a: 0 });
          const n = stops.length;
          const grad = { r: avg.r / n, g: avg.g / n, b: avg.b / n, a: avg.a / n };
          const base = parse(cs.backgroundColor);
          return base && base.a ? over(grad, base) : grad;
        }
      }
      return parse(cs.backgroundColor);
    };
    const out = [];
    let checked = 0;
    const els = [...document.querySelectorAll('body *')];
    for (const el of els) {
      if (!el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (el.closest(SKIP)) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(el);
      // Background: compose layers from the page down to the element.
      const chain = [];
      let opacity = 1;
      let unknown = false;
      for (let x = el; x; x = x.parentElement) {
        const s = getComputedStyle(x);
        opacity *= Number(s.opacity);
        const l = layerOf(s);
        if (l === 'image') { unknown = true; break; }
        if (l && l.a > 0) chain.push(l);
      }
      if (unknown) continue;
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = chain.length - 1; i >= 0; i--) bg = over(chain[i], bg);
      const fg0 = parse(cs.color);
      if (!fg0) continue;
      const fg = over({ ...fg0, a: fg0.a * opacity }, bg);
      const size = parseFloat(cs.fontSize);
      const bold = Number(cs.fontWeight) >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      const got = ratio(fg, bg);
      checked++;
      if (got + 0.01 < need) {
        const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '';
        out.push(`${el.tagName.toLowerCase()}${cls} "${el.textContent.trim().slice(0, 28)}" ${got.toFixed(2)}<${need}`);
      }
    }
    return { checked, failures: [...new Set(out)].slice(0, limit), total: new Set(out).size };
  }, limit);
}
