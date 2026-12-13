import type { Entity, EntityKind } from '@/lib/factory/evolution';

export const directoryLead: Record<EntityKind, string> = {
  "agents": "Agents have defined responsibilities within the factory. Explore how specialist roles execute or review work, which skills guide them and what evidence exists for their contribution.",
  "skills": "Skills are reusable engineering knowledge. Explore the guidance that shapes each execution, when it is used and how learning carries forward into the next task.",
  "tools": "Tools perform specific operations, collect measurements and verify outcomes. Explore what each tool does, how it participates in delivery and which usage is observable."
};

const summaries: Readonly<Record<string, string>> = {
  "agents/design-style-reviewer": "Checks visual consistency, user experience and accessibility against the approved design references.",
  "agents/editorial-content-reviewer": "Checks author voice, reader value, factual meaning and publication claims.",
  "agents/engineering-quality-reviewer": "Checks architecture, correctness, accessibility, performance, security and test evidence.",
  "agents/evidence-scout": "Finds relevant existing skills, context and evidence when discovery is genuinely broad.",
  "agents/factory-learning-reviewer": "Examines repeated defects, acceptance gaps or measured inefficiency for reusable learning.",
  "agents/quality-escalation-reviewer": "Resolves a specific disputed architecture, editorial, UX or verification decision.",
  "agents/seo-escalation-reviewer": "Resolves a specific disputed SEO, routing, CDN or deployment issue.",
  "agents/seo-release-reviewer": "Checks discoverability, metadata, canonical routes and cache-aware release evidence.",
  "skills/editorial-identity": "Preserves author voice, factual meaning and publication permissions.",
  "skills/factory-outcome-audit": "Independently verifies an iteration against its approved contract, implementation, evidence and acceptance checks.",
  "skills/frontend-architecture": "Guides component reuse, state ownership and rendering boundaries.",
  "skills/software-factory": "Coordinates bounded delivery, reuses existing capabilities and verifies acceptance.",
  "skills/speaker-content": "Maintains speaking appearances, recording links and slide decks from supplied material.",
  "skills/visual-regression": "Checks rendered output against explicit baselines at fixed viewport and theme settings.",
  "skills/web-experience-design": "Guides responsive composition using existing typography, tokens and assets.",
  "skills/web-quality": "Diagnoses technical SEO and performance using reproducible measurements and budgets.",
  "tools/shell": "Runs scoped repository commands and deterministic checks.",
  "tools/browser": "Inspects rendered pages at fixed viewport and theme settings.",
  "tools/collector": "Records prompt lifecycle events and native counters in private canonical storage.",
  "tools/verifier": "Validates repository outputs and evidence independently of generated prose.",
  "tools/report": "Validates canonical records and produces reviewed evidence for analysis."
};

export const capabilitySummary = (entity: Entity) =>
  summaries[entity.kind + '/' + entity.slug] ?? entity.purpose;
