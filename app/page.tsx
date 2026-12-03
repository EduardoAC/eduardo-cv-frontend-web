import type { Metadata } from 'next'
import { AUTHOR_EXPERIENCE, AUTHOR_NAME } from '@/lib/identity'
import Introduction from '@/components/Introduction'
import Profiles from '@/components/Profiles'
import Projects from '@/components/Projects'
import ContentBlogs from '@/components/ContentBlogs'
import JobsTimeline from '@/components/JobsTimeline'
import Greetings from '@/components/Greetings'

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://eduardoac.dev';
  const title = `${AUTHOR_NAME} | Product Engineer`;
  const description = `I’m a hands-on product engineer with ${AUTHOR_EXPERIENCE}, including Staff and Principal roles. I build frontend platforms and write and speak about what I learn.`;
  return {
    title,
    description,
    openGraph: {
      type: 'website',
      title,
      description,
      images: [`${baseUrl}/images/profiles/eduardo-aparicio-cardenes-homepage-490px.png`],
    },
  };
}

export default function HomePage() {
  return (
    <main>
      <Introduction />
      <Profiles />
      <Projects />
      <ContentBlogs />
      <JobsTimeline />
      <Greetings />
    </main>
  )
} 