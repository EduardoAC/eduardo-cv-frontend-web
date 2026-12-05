import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Eduardo Aparicio Cardenes Website',
    short_name: 'EduardoAC Website',
    description: 'The professional website of Eduardo Aparicio Cardenes, featuring software engineering articles, conference talks, projects and mentoring.',
    start_url: '/',
    display: 'standalone',
    background_color: '#303030',
    theme_color: '#303030',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  }
}
