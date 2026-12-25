// Claude Code writes user rows the owner did not type: background task notifications, messages from subagents
// and other sessions, system reminders and meta rows. Each can carry its own promptId, but
// the work it starts continues the owner's prompt, so it is attributed to the latest owner prompt of the stream.
// A harness row with no owner prompt before it stays its own prompt. Decisions are made in stream order and the
// state is plain JSON, so an incremental reader and a whole-file parser fold the same rows the same way.
const harnessKinds = new Set(['task-notification', 'peer']);
// Envelopes the harness writes at the start of a row it injects: <system-reminder>, <task-notification>,
// and event envelopes such as <side-sessions-event> or <ci-monitor-event>.
const envelope = /^\s*<(?:system-reminder|task-notification|[a-z]+(?:-[a-z]+)*-(?:event|notification))>/;

const leadingText = (content) => typeof content === 'string' ? content
  : Array.isArray(content) ? content.find((block) => block?.type === 'text' && typeof block.text === 'string')?.text ?? '' : '';

// owner: typed by the owner. harness: written by the harness. continuation: a tool result, an interruption or a
// compaction summary, which belongs to whatever prompt its promptId names and never changes which prompt runs.
// A summary shares the promptId of the prompt that triggered the compaction, so it keeps that attribution.
export function userTurnKind(row) {
  const content = row?.message?.content;
  if (row?.isCompactSummary) return 'continuation';
  if (Array.isArray(content) && content.some((block) => block?.type === 'tool_result')) return 'continuation';
  if (row?.interruptedByCancel || /^\s*\[Request interrupted/.test(leadingText(content))) return 'continuation';
  if (row?.isMeta) return 'harness';
  const kind = row?.origin?.kind;
  if (kind === 'human') return 'owner';
  if (harnessKinds.has(kind)) return 'harness';
  return envelope.test(leadingText(content)) ? 'harness' : 'owner';
}

export const newFold = () => ({ alias: {}, owners: {}, lastOwner: null });

// Fold one user row that carries a promptId. Returns the native prompt its work belongs to, the row's kind, and
// whether that prompt is the row's own. A promptId seen once from the owner is never folded.
export function foldRow(fold, row) {
  const id = row.promptId;
  const kind = userTurnKind(row);
  if (kind === 'owner') {
    delete fold.alias[id];
    fold.owners[id] = true;
    fold.lastOwner = id;
  } else if (kind === 'harness' && !fold.owners[id] && fold.alias[id] === undefined && fold.lastOwner && fold.lastOwner !== id) {
    fold.alias[id] = fold.lastOwner;
  }
  const prompt = fold.alias[id] ?? id;
  return { prompt, kind, own: prompt === id };
}

export const foldedPrompt = (fold, id) => fold.alias[id] ?? id;
