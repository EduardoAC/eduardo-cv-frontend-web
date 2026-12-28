import { projectTestimonials, reconcileLegacyTestimonials } from '@/lib/mentoring/testimonials';
import adplist from './adplist-reviews.json';
import mentoringClub from './mentoring-club-reviews.json';
import catalogue from './testimonial-catalogue.json';

const records = reconcileLegacyTestimonials(
  { adplist, 'mentoring-club': mentoringClub },
  catalogue.legacyRecords,
  catalogue.approvedPortraits,
);

// On 28 December 2026 the owner approved republishing the archive on /mentoring with the original reviewer photos.
export const legacyArchive = projectTestimonials(records, 'existing-archive');
