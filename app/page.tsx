import type { Metadata } from 'next'
import { AUTHOR_EXPERIENCE, AUTHOR_NAME } from '@/lib/identity'
import { getBlogAuthorPerson } from '@/lib/blog/author'
import { createStructuredDataGraph } from '@/lib/blog/breadcrumbs'
import Introduction from '@/components/homepage/Introduction'
import EngineeringBackground from '@/components/homepage/EngineeringBackground'
import EngineeringImpact from '@/components/homepage/EngineeringImpact'
import Profiles from '@/components/homepage/Profiles'
import Projects from '@/components/homepage/Projects'
import EngineeringKnowledge from '@/components/homepage/EngineeringKnowledge'
import JobsTimeline from '@/components/homepage/JobsTimeline'
import Greetings from '@/components/homepage/Greetings'
import EngineeringMentoring from '@/components/homepage/EngineeringMentoring'

const baseUrl = (
  process.env.NEXT_PUBLIC_BASE_URL || 'https://eduardoac.dev'
).replace(/\/$/, '')

export async function generateMetadata(): Promise<Metadata> {
  const title = `${AUTHOR_NAME} | Senior Software Engineer`;
  const description = `Hands-on product engineer with ${AUTHOR_EXPERIENCE}, including Staff and Principal roles. Building scalable platforms that deliver business impact.`;

  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      url: '/',
      siteName: AUTHOR_NAME,
      title,
      description,
      images: [
        `${baseUrl}/images/profiles/eduardo-aparicio-cardenes-homepage-490px.png`
      ],
    },
  };
}

export default function HomePage() {
  const person = getBlogAuthorPerson(baseUrl);

  const structuredData = createStructuredDataGraph([
    {
      '@type': 'WebSite',
      '@id': `${baseUrl}/#website`,
      url: `${baseUrl}/`,
      name: AUTHOR_NAME,
      inLanguage: 'en',
      publisher: {
        '@id': person['@id'],
      },
    },
    person,
  ]);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(
            /</g,
            '\\u003c',
          ),
        }}
      />
      <Introduction />
      <EngineeringBackground />
      <EngineeringImpact />
      <Projects />
      <EngineeringKnowledge />
      <EngineeringMentoring />
      <Profiles />
      <JobsTimeline />
      <Greetings />
    </main>
  )
}