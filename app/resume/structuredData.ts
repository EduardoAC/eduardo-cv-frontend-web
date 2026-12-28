import { getBlogAuthorPerson } from '@/lib/blog/author';
import { createStructuredDataGraph, getAbsoluteSiteUrl } from '@/lib/blog/breadcrumbs';
import type { Experience } from './data';

export const EXPERIENCE_PATH = '/resume';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "March 2025" becomes "2025-03"; "Present" and anything unexpected give no date.
export function isoMonth(value: string) {
  const [month, year] = value.trim().split(/\s+/);
  const index = MONTHS.indexOf(month);
  return index === -1 || !/^\d{4}$/.test(year ?? '') ? undefined : `${year}-${String(index + 1).padStart(2, '0')}`;
}

const plainText = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const organization = (type: string, { company, website }: Experience) => ({
  '@type': type,
  name: company,
  ...(website ? { url: website } : {}),
});

// Each employer is wrapped in a schema.org EmployeeRole, so the graph keeps the job title and the
// dates of every role, not only the current employer.
function employeeRole(entry: Experience) {
  const startDate = isoMonth(entry.startDate);
  const endDate = isoMonth(entry.endDate);
  return {
    '@type': 'EmployeeRole',
    roleName: plainText(entry.position),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
    worksFor: organization('Organization', entry),
  };
}

// The ProfilePage takes the page's own title and description, so the graph never drifts from the metadata.
export function experienceStructuredData(
  entries: Experience[],
  { name, description }: { name: string; description: string },
  baseUrl?: string,
) {
  const url = getAbsoluteSiteUrl(EXPERIENCE_PATH, baseUrl);
  const employers = entries.filter(({ company, education, alongside }) => company && !education && !alongside);
  const schools = entries
    .filter(({ education }) => education)
    .filter(({ company }, index, list) => list.findIndex((entry) => entry.company === company) === index);

  return createStructuredDataGraph([
    {
      '@type': 'ProfilePage',
      '@id': `${url}#profile`,
      url,
      name,
      description,
      inLanguage: 'en',
      mainEntity: {
        ...getBlogAuthorPerson(baseUrl),
        worksFor: employers.map(employeeRole),
        alumniOf: schools.map((entry) => organization('EducationalOrganization', entry)),
      },
    },
  ]);
}
