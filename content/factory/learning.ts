import fs from 'node:fs';
import path from 'node:path';
import type { BlogPost } from '@/lib/blog/markdown';
import { caseStudy, factoryPath } from '@/lib/factory/evolution';

export const learningPath = (slug: string) => `${factoryPath}/learning/${slug}`;

const learningOrder = [
  caseStudy,
  'a-squash-merge-can-hide-a-finished-branch',
  'visual-regression-is-not-a-design-review',
  'the-hidden-cost-of-a-long-ai-conversation',
  'measuring-the-factory-without-making-it-more-expensive',
];
const learningRank = (slug: string) => {
  const index = learningOrder.indexOf(slug);
  return index < 0 ? learningOrder.length : index;
};

export const learningArticles = (JSON.parse(fs.readFileSync(
  path.join(process.cwd(), 'generated/factory-learning.json'), 'utf8',
)) as BlogPost[]).sort((a, b) => learningRank(a.slug) - learningRank(b.slug));
