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
  'cutting-the-factorys-telemetry-token-cost',
];
const learningRank = (slug: string) => {
  const index = learningOrder.indexOf(slug);
  return index < 0 ? learningOrder.length : index;
};

export const learningArticles = (JSON.parse(fs.readFileSync(
  path.join(process.cwd(), 'generated/factory-learning.json'), 'utf8',
)) as BlogPost[]).sort((a, b) => learningRank(a.slug) - learningRank(b.slug));

const editorialSummaries: Readonly<Partial<Record<string, string>>> = {
  'a-squash-merge-can-hide-a-finished-branch':
    'How to check branch content and merged pull requests before removing worktrees or local branches.',
  'building-the-software-factory-with-the-software-factory':
    'How I verified automatic prompt capture in the active checkout, reconciled the recorded usage and turned the finding into a reusable rule.',
  'measuring-the-factory-without-making-it-more-expensive':
    'How deterministic collection separates routine measurement from model reasoning, and why shared usage needs explicit boundaries.',
  'cutting-the-factorys-telemetry-token-cost':
    'How taking telemetry out of the prompt cut the tokens the Factory spent on measuring itself, with every request still attributed and checked against the ledger.',
  'the-hidden-cost-of-a-long-ai-conversation':
    'Why a short answer can still require substantial input processing, and what two measured prompt windows reveal.',
  'turning-a-prototype-into-a-maintainable-page':
    'How to translate an approved prototype into maintainable components and use the Blog pipeline for engineering articles.',
  'visual-regression-is-not-a-design-review':
    'Why comparing with a previous screenshot can preserve the wrong design, and how to choose a meaningful reference.',
};

export const learningSummary = (article: BlogPost) =>
  editorialSummaries[article.slug] ?? article.summary ?? article.description;
