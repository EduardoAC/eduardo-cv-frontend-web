import { projectTestimonials, reconcileLegacyTestimonials } from '@/lib/mentoring/testimonials';
import adplist from './adplist-reviews.json';
import mentoringClub from './mentoring-club-reviews.json';
import catalogue from './testimonial-catalogue.json';

const records = reconcileLegacyTestimonials(
  { adplist, 'mentoring-club': mentoringClub },
  catalogue.legacyRecords,
  catalogue.approvedPortraits,
);

// The new route does not inherit the old surface’s photo clearance.
export const legacyArchive = projectTestimonials(
  records.map(({ author: { name, role, portrait }, ...record }) => ({ ...record, author: { name, role, portrait } })),
  'existing-archive',
);

export const testimonialAnchors = legacyArchive.map(record => record.anchor);
