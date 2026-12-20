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
  'keep-passing-validation-quiet': {
    summary: 'A passing full validation printed about 100 KB that agents kept re-reading. Compact output cut the tokens an agent used to run and report it by 53%.',
    problem: 'Every check reported each passing test and build step in full.',
    change: 'Each gate now writes to its own log. The terminal shows one line per gate, a short excerpt when a gate fails and the path to a JSON summary. I fixed the Sass deprecations where they started, and the compiled CSS stayed byte-identical.',
    outcome: 'Across two matched runs on each side, an agent reporting a passing full validation used 95.8k tokens instead of 205.5k. Diagnosing a planted failing test fell from 237.8k to 199.6k. Every answer was correct.',
    investment: 'About 22.2 million tokens, almost all cached reads. Most of it came from doing the work at the end of a long session.',
    takeaway: 'I treat everything a tool prints as context the agent pays for again on every later call. A passing check should say that it passed and where its evidence lives. A failing check should show the failure and little else.',
    next: 'Measure the saving on ordinary delivery tasks, and start optimisation work in a fresh session to lower its one-time cost.',
  },
};
