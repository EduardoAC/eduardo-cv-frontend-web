import type { Metadata } from 'next';
import { AUTHOR_NAME } from '@/lib/identity';
import Link from 'next/link';
import Container from '@/components/layout/Container';
import {
  getFrontendProfileVersion,
  getFrontendProfileVersions,
  type FrontendProfileVersionId,
} from '@/app/frontend-profile/data';

interface PageProps {
  params: Promise<{
    version: string;
  }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  return getFrontendProfileVersions().map((version) => ({
    version: version.id,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { version } = await params;
  const versionId = version as FrontendProfileVersionId;
  const activeVersion = getFrontendProfileVersion(versionId);

  if (!activeVersion) {
    return {
      title: 'Release Notes',
      description: 'Detailed release notes for this profile version.',
    };
  }

  return {
    title: `Release notes: ${activeVersion.title} | ${AUTHOR_NAME}`,
    description: `Detailed changelog for ${activeVersion.label}.`,
    alternates: { canonical: `/profile/${activeVersion.id}/frontend/release-notes` },
    robots: { index: false, follow: true },
  };
}

export default async function FrontendReleaseNotesPage({ params }: PageProps) {
  const { version } = await params;
  const versionId = version as FrontendProfileVersionId;
  const activeVersion = getFrontendProfileVersion(versionId);

  if (!activeVersion) {
    return (
      <Container as="main" variant="default" padding="large" className="text-align-left">
        <h1>Release Notes</h1>
        <p>We could not find the changelog for this profile version.</p>
        <Link href="/profile/v2/frontend" className="snap-link snap-read-more">
          Back to profile overview
        </Link>
      </Container>
    );
  }

  return (
    <Container as="main" variant="default" padding="large" className="release-notes-page text-align-left">
      <header style={{ marginBottom: '2rem' }}>
        <Link
          href={`/profile/${versionId}/frontend`}
          className="snap-link snap-read-more"
        >
          ← Back to {activeVersion.label}
        </Link>
        <h1 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>
          {activeVersion.title} – Release Notes
        </h1>
        <p style={{ color: 'var(--color-text-secondary)' }}>
          {activeVersion.heroTagline}
        </p>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.95rem' }}>
          {activeVersion.releaseWindow}
        </p>
      </header>

      <section style={{ marginBottom: '2.5rem' }}>
        <h2>Changelog</h2>
        <ul style={{ paddingLeft: '20px', lineHeight: 1.6 }}>
          {activeVersion.changelog.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

  <section style={{ marginBottom: '2rem' }}>
    <h2>Highlights</h2>
    <p style={{ maxWidth: '760px', color: 'var(--color-text-secondary)' }}>
      {activeVersion.summary}
    </p>
  </section>

  {activeVersion.metrics.length > 0 ? (
    <section style={{ marginBottom: '2.5rem' }}>
      <h2>Release Metrics</h2>
      <div
        style={{
          display: 'grid',
          gap: '16px',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        }}
      >
        {activeVersion.metrics.map((metric) => (
          <div
            key={metric.label}
            style={{
              borderRadius: '16px',
              border: '1px solid var(--color-border-subtle)',
              padding: '16px',
              background: 'var(--color-surface-elevated)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {metric.value}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
              {metric.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  ) : null}

      <footer>
        <Link
          href={`/profile/${versionId}/frontend`}
          className="snap-link snap-read-more"
        >
          Explore the full profile
        </Link>
      </footer>
    </Container>
  );
}
