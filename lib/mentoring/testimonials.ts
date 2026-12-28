import { createHash } from 'node:crypto';

export const legacyPlatforms = ['adplist', 'mentoring-club'] as const;
export type LegacyPlatform = typeof legacyPlatforms[number];
export type TestimonialPlatform = LegacyPlatform | 'direct';

export const testimonialCategories = [
  'career-growth',
  'technical-skills',
  'interviews',
  'engineering-leadership',
  'personal-growth',
] as const;
type Category = typeof testimonialCategories[number];

type LegacyReview = {
  name: string;
  title: string;
  date: string;
  text: string;
  image: string;
  badges?: string[];
  rating?: number;
};

type LegacyRecord = {
  id: string;
  platform: string;
  sha256: string;
  publication: string;
  categories: readonly string[];
  languages?: readonly string[];
};

export type TestimonialPortrait = {
  src: string;
  width: number;
  height: number;
};

type Source = {
  kind: 'legacy-archive' | 'direct-submission';
  platform: TestimonialPlatform;
  link?: { kind: 'review' | 'profile'; href: string };
};

export type Testimonial = {
  id: string;
  publication: 'legacy-only' | 'approved' | 'pending' | 'withdrawn';
  author: { name: string; role: string; portrait?: TestimonialPortrait; legacyAvatar?: string };
  text: string;
  date: { label: string; iso: string } | null;
  originalTags: readonly string[];
  rating?: { value: number; scale: 5 };
  categories: readonly Category[];
  languages?: readonly string[];
  source: Source;
};

export type PublicTestimonial = Omit<Testimonial, 'publication'> & { anchor: string };

const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const categoryValues = new Set<string>(testimonialCategories);
const platformValues = new Set<string>(legacyPlatforms);
const publicationValues = new Set<string>(['legacy-only', 'approved', 'pending', 'withdrawn']);
const legacyAvatarPatterns: Record<LegacyPlatform, RegExp> = {
  adplist: /^https:\/\/adplist-bucket\.s3\.(?:us-east-2\.)?amazonaws\.com\/media\/profile_photos\/[a-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i,
  'mentoring-club': /^https:\/\/mentoring-club-mentors\.s3\.eu-central-1\.amazonaws\.com\/profilepics\/medium\/[a-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i,
};

function legacyDate(label: string) {
  const monthFirst = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(label);
  const dayFirst = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(label);
  const month = months.indexOf(monthFirst?.[1] ?? dayFirst?.[2] ?? '');
  const day = Number(monthFirst?.[2] ?? dayFirst?.[1]);
  const year = Number(monthFirst?.[3] ?? dayFirst?.[3]);
  if (month === -1 || !Number.isInteger(day) || year < 1000) throw new Error('Invalid legacy testimonial date');
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month) throw new Error('Invalid legacy testimonial date');
  return { label, iso: date.toISOString().slice(0, 10) };
}

export function legacyReviewDigest(review: LegacyReview): string {
  return createHash('sha256').update(JSON.stringify(review)).digest('hex');
}

function checkedPortrait(portrait: TestimonialPortrait): TestimonialPortrait {
  const { src, width, height } = portrait;
  const safePath = /^\/images\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(src);
  if (!safePath || !Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error('Invalid local testimonial portrait');
  }
  return { src, width, height };
}

export function reconcileLegacyTestimonials(
  archive: Readonly<Record<LegacyPlatform, readonly LegacyReview[]>>,
  records: readonly LegacyRecord[],
  approvedPortraits: Readonly<Record<string, TestimonialPortrait>>,
): Testimonial[] {
  const bySource = new Map<string, LegacyRecord>();
  const ids = new Set<string>();

  for (const record of records) {
    const { id, platform, sha256, publication, categories, languages } = record;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) {
      throw new Error('Invalid or duplicate testimonial identifier: ' + id);
    }
    if (!platformValues.has(platform) || !/^[a-f0-9]{64}$/.test(sha256) || bySource.has(platform + ':' + sha256)) {
      throw new Error('Invalid or duplicate legacy testimonial source: ' + id);
    }
    if (!publicationValues.has(publication)) throw new Error('Invalid testimonial publication state: ' + id);
    if (categories.some(category => !categoryValues.has(category)) || new Set(categories).size !== categories.length) {
      throw new Error('Invalid testimonial categories: ' + id);
    }
    if (languages?.some(language => !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(language))
        || (languages && new Set(languages).size !== languages.length)) {
      throw new Error('Invalid testimonial languages: ' + id);
    }
    ids.add(id);
    bySource.set(platform + ':' + sha256, record);
  }

  const portraits = new Map(Object.entries(approvedPortraits).map(([id, portrait]) => {
    if (!ids.has(id)) throw new Error('Portrait has no matching testimonial: ' + id);
    return [id, checkedPortrait(portrait)] as const;
  }));

  const testimonials = legacyPlatforms.flatMap(platform => archive[platform].map((review): Testimonial => {
    const sourceKey = platform + ':' + legacyReviewDigest(review);
    const record = bySource.get(sourceKey);
    if (!record) throw new Error('Unexpected or altered legacy testimonial in ' + platform);
    bySource.delete(sourceKey);
    const portrait = portraits.get(record.id);
    if (review.rating !== undefined && (!Number.isInteger(review.rating) || review.rating < 1 || review.rating > 5)) {
      throw new Error('Invalid legacy testimonial rating: ' + record.id);
    }

    return {
      id: record.id,
      publication: record.publication as Testimonial['publication'],
      author: { name: review.name, role: review.title, ...(portrait && { portrait }), legacyAvatar: review.image },
      text: review.text,
      date: legacyDate(review.date),
      originalTags: review.badges ?? [],
      rating: review.rating === undefined ? undefined : { value: review.rating, scale: 5 },
      categories: record.categories as readonly Category[],
      languages: record.languages,
      source: { kind: 'legacy-archive', platform },
    };
  }));

  if (bySource.size) throw new Error('Missing legacy testimonials: ' + bySource.size);
  return testimonials;
}

function publicSource({ kind, platform, link }: Source): Source {
  if (!link) return { kind, platform };
  const url = new URL(link.href);
  if (url.protocol !== 'https:' || url.username || url.password || !['review', 'profile'].includes(link.kind)) {
    throw new Error('Invalid testimonial source link');
  }
  return { kind, platform, link: { kind: link.kind, href: link.href } };
}

export function projectTestimonials(
  records: readonly Testimonial[],
  surface: 'approved' | 'existing-archive' = 'approved',
): PublicTestimonial[] {
  return records
    .filter(record => record.publication === 'approved'
      || (surface === 'existing-archive' && record.publication === 'legacy-only'))
    .map(({ id, author, text, date, originalTags, rating, categories, languages, source }) => ({
      id,
      anchor: 'testimonial-' + id,
      author: {
        name: author.name,
        role: author.role,
        ...(author.portrait && { portrait: checkedPortrait(author.portrait) }),
        ...(surface === 'existing-archive' && !author.portrait && source.kind === 'legacy-archive'
          && source.platform !== 'direct' && author.legacyAvatar && legacyAvatarPatterns[source.platform].test(author.legacyAvatar)
          && { legacyAvatar: author.legacyAvatar }),
      },
      text,
      date: date && { label: date.label, iso: date.iso },
      originalTags: [...originalTags],
      rating: rating && { value: rating.value, scale: rating.scale },
      categories: [...categories],
      languages: languages && [...languages],
      source: publicSource(source),
    }));
}
