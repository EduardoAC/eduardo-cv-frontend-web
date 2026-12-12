import { promptExecutions, promptSummaries } from '@/lib/factory/prompt-records';
import { publicPromptReport } from '@/scripts/factory/prompt-breakdown.mjs';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return [...promptExecutions, ...promptSummaries].map(({ id }) => ({ slug: id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const execution = promptExecutions.find(({ id }) => id === slug);
  if (execution) return Response.json(publicPromptReport(execution));
  const summary = promptSummaries.find(({ id }) => id === slug);
  if (!summary) return Response.json({ error: 'Prompt report unavailable' }, { status: 404 });
  return Response.json({
    version: '1.0.0', id: summary.id, cutoff: summary.cutoff,
    executionComplete: false, inclusive: null, provenance: summary.provenance,
    streams: [{
      id: summary.id, parent: null, role: summary.role, coverage: 'summary_only', usage: summary.usage,
      exclusiveTokens: summary.usage.total_tokens, unallocatedTokens: summary.usage.total_tokens,
      promptTokens: null, skills: [], tools: [],
    }],
  });
}
