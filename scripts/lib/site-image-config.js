const fs = require('fs');
const path = require('path');

const speakerAppearances = require('../../content/speaker/appearances.json');
const mentoringMedia = require('../../content/mentoring/media.json');
const experienceMedia = require('../../content/experience/media.json');

const siteImageVariantOptions = { outputSubdirectory: 'generated/site-images', variantName: 'site' };
const speakerCoverWidths = [400, 640, 960, 1280];
// Resume logos render in a 52 px tile; read them from the resume data so a new
// employer logo gets its variants without a second list.
const resumeLogoSources = [...new Set(Array.from(
  fs.readFileSync(path.join(__dirname, '../../app/resume/data.ts'), 'utf8').matchAll(/\blogo(?:Dark)?: '([^']+)'/g),
  (match) => match[1],
))];
const projectCardSources = [
  '/images/SharonLogo-optimized-1280.webp',
  '/images/eventBuddyLogo-optimized-1280.webp',
  '/images/dreammakerfactory-optimized-1280.webp',
  '/images/TuOcioPorfolio-optimized-1280.webp',
  '/images/TrainersWoD-optimized-1280.webp',
  '/images/proyectoAdoptame-optimized-1280.webp',
];
const speakerCoverImages = ({ deck, cover, recording }) => ({
  opening: deck?.slides[0]?.preview,
  cover,
  poster: recording?.thumbnail,
});

const SITE_IMAGE_SPECS = [
  ...Object.entries(mentoringMedia).map(([role, image]) => ({
    source: image.src,
    widths: role === 'story' ? speakerCoverWidths : image.highDensitySrc ? [] : [320, 490, 640, 800, 960],
    preparedSources: image.highDensitySrc ? [image.src, image.highDensitySrc] : undefined,
    usage: 'mentor-' + role,
  })),
  // The resume welcome illustration ships as two prepared files, served by width through the site loader.
  ...Object.entries(experienceMedia).map(([role, image]) => ({
    source: image.src,
    widths: [],
    preparedSources: [image.src, image.highDensitySrc],
    usage: 'experience-' + role,
  })),
  ...speakerAppearances.flatMap((appearance) => {
    const sources = new Set(Object.values(speakerCoverImages(appearance)).map((image) => image?.src));
    sources.delete(undefined);
    return [...sources].map((source) => ({ source, widths: speakerCoverWidths, usage: 'speaker-cover' }));
  }),
  {
    source: '/images/speaker/eduardo-speaking-welcome.webp',
    widths: [80, 120, 160, 245, 340, 432],
    usage: 'speaker-invitation',
  },
  {
    source: '/images/speaker/eduardo-aparicio-cardenes-react-alicante-2026.webp',
    widths: [400, 540, 720],
    usage: 'speaker-intro',
  },
  {
    source: '/images/projects/eduardo-aparicio-cardenes-projects-hero-image.webp',
    widths: [400, 640, 768, 960, 1120],
    usage: 'projects-hero',
  },
  ...projectCardSources.map((source) => ({ source, widths: [360, 540, 640, 768, 960], usage: 'project-card' })),
  ...resumeLogoSources.map((source) => ({ source, widths: [60, 120, 180], usage: 'resume-logo' })),
  {
    source: '/images/introduction-image-1280-optimized-1280.webp',
    widths: [640, 768, 960, 1200, 1280],
    usage: 'home-hero',
  },
  {
    source: '/images/code-projects-done-optimized-1280.webp',
    widths: [300, 400, 640],
    usage: 'home-promo',
  },
  {
    source: '/images/projects/prerender-spa-race-1280.webp',
    widths: [400, 640, 960, 1280],
    usage: 'project-hero',
  },
  {
    source: '/images/ideas-content-blog-optimized-1280.webp',
    widths: [300, 400, 640],
    usage: 'home-promo',
  },
  {
    source: '/images/jobs-timeline-optimized-1280.webp',
    widths: [300, 400, 640],
    usage: 'home-promo',
  },
  {
    source: '/images/finding-the-secrets-optimized-1280.webp',
    widths: [300, 400, 640],
    usage: 'home-promo',
  },
  {
    source: '/images/about-eduardo-hacktheviual-1280-optimized-1280.webp',
    widths: [640, 768, 960, 1200, 1280],
    usage: 'about-hero',
  },
  {
    source: '/images/photo-working-optimized-1280.webp',
    widths: [320, 400, 640],
    usage: 'about-inline',
  },
  {
    source: '/images/my-life-timeline-optimized-1280.webp',
    widths: [400, 640, 800],
    usage: 'about-inline',
  },
  {
    source: '/images/eduardo-challenge-complete-optimized-1280.webp',
    widths: [320, 500, 640],
    usage: 'about-inline',
  },
  {
    source: '/images/comingsoon-optimized-1280.webp',
    widths: [640, 768, 960, 1200, 1280],
    usage: 'coming-soon-hero',
  },
  {
    source: '/images/world-wide-map-optimized.svg',
    widths: [640, 960, 1280, 1920],
    usage: 'contact-background',
    allowUpscale: true,
  },
  {
    source: '/images/profiles/frontend-profile-490px.webp',
    widths: [245, 325, 490],
    usage: 'profile-tile',
  },
  {
    source: '/images/profiles/software-architect-profile-490px.webp',
    widths: [245, 325, 490],
    usage: 'profile-tile',
  },
  {
    source: '/images/profiles/eduardo-aparicio-cardenes-homepage-490px.webp',
    widths: [245, 325, 490],
    usage: 'profile-tile',
  },
  {
    source: '/images/profiles/mentor-profile-490px.webp',
    widths: [245, 325, 490],
    usage: 'profile-tile',
  },
  {
    source: '/images/profiles/backend-profile-490px-mirror.webp',
    widths: [245, 325, 490],
    usage: 'profile-tile',
  },
  {
    source: '/images/frontend/frontend-profile-v1-card.webp',
    widths: [768, 960, 1200],
    usage: 'frontend-hero-card',
  },
  {
    source: '/images/frontend/frontend-profile-v2.webp',
    widths: [768, 960, 1200, 1536],
    usage: 'frontend-hero-card',
  },
  {
    source: '/images/frontend/languages.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/frameworks-libraries-plugins.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/responsive-web-design.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/performance.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/testing.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/modern-frontend-archtiecture.webp',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/tooling-dx-optimized.webp',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/performance-optimized.webp',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/testing-confidence-optimized.webp',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/frontend/leadership-collaboration-optimized.webp',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/backend/languages.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/backend/frameworks.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/backend/comunications-rest-api.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/backend/performance.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/backend/testing-debuging.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/software-architect/architect-definition.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/software-architect/website-technology.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/software-architect/software-architect-development-steps.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
  {
    source: '/images/software-architect/scrum-methodology.jpg',
    widths: [180, 300, 340],
    usage: 'profile-strength',
  },
];

const getSiteImageSpecs = () => SITE_IMAGE_SPECS;

module.exports = {
  SITE_IMAGE_SPECS,
  getSiteImageSpecs,
  siteImageVariantOptions,
  speakerCoverImages,
  speakerCoverWidths,
};
