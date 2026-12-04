import { parseChapter } from './text';
import type { Story } from './types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A standalone, offline HTML copy of a work: metadata, then every chapter. All text is escaped. */
export function workHtml(story: Story, author: string): string {
  const meta: [string, string][] = [
    ['Rating', story.rating ?? 'Not rated'],
    ['Warnings', story.warnings.join(', ')],
    ['Fandoms', story.fandoms.join(', ')],
    ['Relationships', story.relationships.join(', ')],
    ['Characters', story.characters.join(', ')],
    ['Tags', story.tags.join(', ')],
  ].filter(([, v]) => v) as [string, string][];
  const chapters = story.chapters
    .map((ch, i) => {
      const body = parseChapter(ch.body)
        .blocks.map((b) => (b.kind === 'break' ? '<hr>' : `<p>${esc(b.text).replace(/\n/g, '<br>')}</p>`))
        .join('\n');
      return `<section><h2>${esc(ch.title ?? `Chapter ${i + 1}`)}</h2>\n${body}</section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(story.title)} by ${esc(author)}</title>
<style>body{max-width:40rem;margin:2rem auto;padding:0 1rem;font:1.1rem/1.7 Georgia,serif;color:#2a1f2b;background:#fbf7ef}
h1,h2{font-weight:normal}dl{font:0.85rem/1.5 system-ui,sans-serif}dt{font-weight:bold;float:left;clear:left;margin-right:.5rem}
dd{margin:0 0 .3rem}p{white-space:pre-wrap;margin:0 0 1em}hr{border:0;text-align:center}hr::after{content:"* * *"}
section{margin-top:3rem}footer{margin-top:3rem;font:0.8rem system-ui,sans-serif;color:#6a5a66}</style></head>
<body><h1>${esc(story.title)}</h1><p>by ${esc(author)}</p>
<dl>${meta.map(([k, v]) => `<dt>${k}:</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${story.summary ? `<h2>Summary</h2><p>${esc(story.summary)}</p>` : ''}
${chapters}
<footer>Downloaded from Nyxoria${story.publicDomain ? ` · ${esc(story.publicDomain.firstPublished)}, public domain` : ''}.</footer>
</body></html>`;
}

/** Saves the work as an HTML file. */
export function downloadWork(story: Story, author: string) {
  const blob = new Blob([workHtml(story, author)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${story.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'story'}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
