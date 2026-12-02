const { readFileSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { DomUtils, parseDocument } = require('htmlparser2');

function exportPathname(pathname) {
  if (typeof pathname !== 'string' || !/^\/(?!\/)/.test(pathname) || /[%](?:2f|5c|00)/i.test(pathname)) return null;
  try {
    const decoded = decodeURIComponent(pathname);
    return /%[\da-f]{2}|[\\\x00-\x1f?#]|(?:^|\/)\.{1,2}(?:\/|$)|\/\//.test(decoded) ? null : decoded;
  } catch {
    return null;
  }
}

function exportedFile(root, pathname) {
  const safe = exportPathname(pathname);
  if (!safe) return undefined;
  const stem = safe.replace(/\/$/, '') || '/index';
  const candidates = safe.endsWith('/') && safe !== '/' ? [`${stem}.html`, `${stem}/index.html`] : [stem, `${stem}.html`, `${stem}/index.html`];
  return candidates.map((part) => join(root, part)).find((file) => statSync(file, { throwIfNoEntry: false })?.isFile());
}

function readHtml(html) {
  const document = parseDocument(html);
  const elements = DomUtils.findAll((node) => {
    for (let parent = node.parent; parent; parent = parent.parent) if (parent.name === 'template') return false;
    return true;
  }, document.children);
  const withTag = (name) => elements.filter((node) => node.name === name);
  const text = (node) => DomUtils.textContent(node).replace(/\s+/g, ' ').trim();
  const canonical = withTag('link').filter(({ attribs }) => attribs.rel?.toLowerCase().split(/\s+/).includes('canonical'))
    .map(({ attribs }) => attribs.href);
  const meta = (key) => withTag('meta').filter(({ attribs }) => (attribs.name ?? attribs.property)?.toLowerCase() === key)
    .map(({ attribs }) => attribs.content);
  const idCounts = new Map();
  for (const { attribs: { id } } of elements) if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  const links = withTag('a').filter(({ attribs }) => attribs.href).map(({ attribs }) => attribs.href);
  return { elements, withTag, text, canonical, meta, idCounts, links };
}

function resolveExport(root, origin) {
  const files = new Map();
  const pages = new Map();
  const file = (pathname) => {
    if (!files.has(pathname)) files.set(pathname, exportedFile(root, pathname));
    return files.get(pathname);
  };
  const page = (pathname) => {
    const filename = file(pathname);
    if (!filename?.endsWith('.html')) return undefined;
    if (!pages.has(filename)) pages.set(filename, readHtml(readFileSync(filename, 'utf8')));
    return pages.get(filename);
  };
  const link = (href, from) => {
    try {
      const url = new URL(href, new URL(from, origin));
      if (url.origin !== origin) return { external: true };
      const target = file(url.pathname);
      const fragment = decodeURIComponent(url.hash.slice(1));
      return { url, target, valid: Boolean(target && (!fragment || !target.endsWith('.html') || page(url.pathname)?.idCounts.has(fragment))) };
    } catch {
      return { valid: false };
    }
  };
  return { file, page, link };
}

module.exports = { exportPathname, readHtml, resolveExport };
