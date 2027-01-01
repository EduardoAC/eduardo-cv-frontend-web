// Plain-text helpers for role records, with no styles or images, so client code such as the
// Resume city experiment can import them without pulling in the server-rendered timeline.

// Roles without curated highlights fall back to the first statement of their own description.
export function firstStatement(html: string) {
  const first = html.match(/<li>([\s\S]*?)<\/li>/)?.[1] ?? html;
  const text = first
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
  const sentence = text.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? text;
  return sentence.length > 240 ? `${sentence.slice(0, 237).replace(/\s\S*$/, '')}…` : sentence;
}

// Lower-case ASCII words joined by hyphens: "Rey Juan Carlos University" becomes "rey-juan-carlos-university".
export function slug(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// A stable anchor for each role, so a link can point at it.
export function roleId({ company, position }: { company: string; position: string }) {
  return slug(company || position);
}
