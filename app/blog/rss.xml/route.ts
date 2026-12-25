import fs from 'fs';
import path from 'path';
import { getFeedPosts } from '@/lib/blog/markdown';
import { buildRss } from '@/lib/blog/rss';

export const dynamic = 'force-static';

// scripts/lib/feed-diagrams.js writes these PNG copies of the inline Mermaid SVGs.
const diagramImage = (key: string): string | undefined => {
  const sitePath = `/generated/blog-diagrams/${key}.png`;
  return fs.existsSync(path.join(process.cwd(), 'public', sitePath)) ? sitePath : undefined;
};

export function GET() {
  return new Response(buildRss(getFeedPosts(), diagramImage), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
