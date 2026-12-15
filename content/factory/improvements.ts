import type { improvements } from '@/lib/factory/evolution';

type ImprovementCopy = {
  summary: string;
  problem: string;
  change: string;
  outcome: string;
  investment: string;
  takeaway: string;
  next: string;
};

export const improvementEditorial: Record<(typeof improvements)[number]['slug'], ImprovementCopy> = {
  'prove-capture-in-the-actual-checkout': {
    summary: 'A collector passing tests is not proof that the real checkout is instrumented. An ordinary prompt produced a canonical record and its requests reconciled after Stop.',
    problem: 'Passing collector tests did not establish that a real prompt in the active checkout was being captured.',
    change: 'Verify the native lifecycle and canonical record in the actual checkout, then reconcile the requests at Stop.',
    outcome: 'An ordinary prompt produced a reconciled record. Its recorded requests reconciled after Stop.',
    investment: 'No exclusive allocation. Shared preflight investment belongs to the feature boundary, not this individual change.',
    takeaway: 'I use an ordinary prompt in the checkout where the work will happen. I check that the automatic record appeared and compare its request counters with the native record after Stop.',
    next: 'Confirm ordinary prompts continue to produce reconciled records in later deliveries, including interrupted runs where observable.',
  },
  'separate-observed-usage-from-execution-cost': {
    summary: 'Historical observations now retain their own measurement boundaries. Readers can inspect each window without assuming it represents an entire delivery.',
    problem: 'Historical windows can overlap or omit phases of the same task, so adding them may overstate consumption.',
    change: 'Preserve each original window and its measurement boundary; expose links to supporting evidence.',
    outcome: 'Readers can inspect figures without implying a combined unique total. The historical figures link to the definition of each measurement boundary.',
    investment: 'Not exclusively allocated.',
    takeaway: 'I keep the original cutoff with each record. I combine windows only after I can reconcile unique requests across them, including any reviewer activity.',
    next: 'Reconcile future prompt and delegated execution events when the provider exposes reliable ownership.',
  },
};
