// Generated views (tree JSON and HTML) are regenerable from the store, so they alone are pruned. Retention keeps
// whichever set is larger: the newest `keep` views, or every view from the last `days` days.
import fs from 'node:fs';
import path from 'node:path';

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function html(result) {
  const row = (node, depth) => {
    const t = node.kind === 'bucket' || !node.scope.total ? node.origin : node.scope;
    return `<tr><td style="padding-left:${depth}em">${escape(node.kind)} ${escape(node.label ?? node.id.split('/').at(-1))}</td>`
      + `<td>${t.total}</td><td>${t.cache_read}</td><td>${t.cache_write}</td><td>${t.uncached}</td><td>${t.output}</td></tr>`
      + node.children.map((child) => row(child, depth + 1)).join('');
  };
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Cost tree</title>
<style>body{font:14px system-ui;margin:2em}table{border-collapse:collapse}td,th{padding:2px 8px;text-align:right}td:first-child{text-align:left}</style>
<p>${escape(result.prompt)} · ${escape(JSON.stringify(result.metrics))}</p>
<table><tr><th>Node</th><th>Total</th><th>Read</th><th>Write</th><th>Uncached</th><th>Output</th></tr>${row(result.tree, 0)}</table></html>\n`;
}

export function writeView(dir, result, { now = Date.now(), keep = 50, days = 14 } = {}) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const base = `${result.prompt.replace(/[^\w.-]+/g, '_').slice(-80)}-${now}`;
  const json = path.join(dir, `${base}.json`);
  fs.writeFileSync(json, `${JSON.stringify(result)}\n`, { mode: 0o600 });
  fs.writeFileSync(path.join(dir, `${base}.html`), html(result), { mode: 0o600 });
  return { json, html: path.join(dir, `${base}.html`), removed: retain(dir, { now, keep, days }) };
}

// Views are pairs <base>.json/<base>.html whose base ends in -<epoch ms>. Other files are never touched.
export function retain(dir, { now = Date.now(), keep = 50, days = 14 } = {}) {
  const views = new Map();
  for (const name of fs.readdirSync(dir)) {
    const match = /^(.+-(\d{13}))\.(json|html)$/.exec(name);
    if (match) views.set(match[1], Number(match[2]));
  }
  const ordered = [...views.entries()].sort((a, b) => b[1] - a[1]);
  const byCount = new Set(ordered.slice(0, keep).map(([base]) => base));
  const byAge = new Set(ordered.filter(([, at]) => now - at <= days * 86_400_000).map(([base]) => base));
  const kept = byCount.size >= byAge.size ? byCount : byAge;
  const removed = [];
  for (const [base] of ordered) {
    if (kept.has(base)) continue;
    for (const ext of ['json', 'html']) fs.rmSync(path.join(dir, `${base}.${ext}`), { force: true });
    removed.push(base);
  }
  return removed.length;
}
