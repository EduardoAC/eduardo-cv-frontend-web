import type { Metadata, Viewport } from 'next';
import Image from '@/components/SiteImage';
import Link from 'next/link';
import { AUTHOR_NAME } from '@/lib/identity';
import { getSiteImageDimensions } from '@/lib/images/siteImageData';
import { ABOUT_CHALLENGE_IMAGE_SIZES } from '@/lib/images/siteSizes';
import { GrowthCycle } from './GrowthCycle';
import styles from './About.module.scss';

const title = `The Story of ${AUTHOR_NAME}`;
// Browser and share titles follow the site's "Page | Author" pattern; the heading keeps the story title.
const documentTitle = `My Story | ${AUTHOR_NAME}`;
const description = 'How I grew up with computers, found my love of making things, and learned what perseverance and helping others mean to me.';
const heroImage = '/images/about-eduardo-hacktheviual-1280-optimized-1280.webp';
const teamImage = '/images/photo-working-optimized-1280.webp';
const challengeImage = '/images/eduardo-challenge-complete-optimized-1280.webp';

export const metadata: Metadata = {
  title: documentTitle,
  description,
  alternates: { canonical: '/about' },
  openGraph: {
    type: 'website',
    url: '/about',
    title: documentTitle,
    description,
    images: [{
      url: '/images/about-eduardo-hacktheviual-1280.jpg',
      width: 1280,
      height: 853,
      alt: 'Two people demonstrating a project on stage at Hack The Visual',
    }],
  },
};

export const viewport: Viewport = {
  maximumScale: undefined,
  userScalable: true,
};

const milestones = [
  {
    period: 'Early years',
    title: 'Discovering computers',
    description: 'My mum introduced me to computers. I went on to assemble and repair them and help people with their own machines.',
  },
  {
    period: 'University years',
    title: 'Learning how things worked',
    description: 'I studied computing at ULPGC, worked on mobile robot odometry and studied computer graphics, games and virtual reality at Rey Juan Carlos University.',
  },
  {
    period: '2010s',
    title: 'Turning ideas into reality',
    description: 'GlobalIncubator taught me to test ideas early. That carried into Dream Maker Factory and hackathons such as Hack The Visual, where our team won the Interactive Visuals challenge for Sharon.',
  },
  {
    period: '2020s and beyond',
    title: 'Building and sharing',
    description: 'I began mentoring through The Mentoring Club in 2023, created GenX API and shared what I learnt through working examples, writing and talks.',
  },
];

export default function AboutPage() {
  return (
    <main className={styles.story} aria-labelledby="about-title">
      <header className={`${styles.frame} ${styles.hero}`}>
        <div>
          <h1 id="about-title">{title}</h1>
          <p className={styles.lead}>Maker. Building a better future.</p>
          <div className={styles.prose}>
            <p>
              Hi! I’m Eduardo. I love learning how things work, questioning what we think is
              possible and turning ideas into something real.
            </p>
            <p>
              I’ve always wanted to become the best version of myself. Technology gives me a way
              to create, explore my imagination and contribute to a better future.
            </p>
            <p>
              Along the way, I’ve discovered how rewarding it can be to help someone find their
              own path. This is the story of how I got here and why I keep going.
            </p>
          </div>
        </div>
        <figure className={styles.heroPhoto}>
          <Image
            src={heroImage}
            {...getSiteImageDimensions(heroImage, { width: 1280, height: 853 })}
            sizes="(min-width: 1200px) 572px, (min-width: 864px) 48vw, calc(100vw - 2rem)"
            alt="Two people holding up devices as they demonstrate a project to an audience"
            preload
          />
          <figcaption>Hack The Visual · London, June 2015</figcaption>
        </figure>
      </header>

      <section className={`${styles.frame} ${styles.chapter} ${styles.origins} ${styles.ruled}`} aria-labelledby="origins">
        <div className={styles.prose}>
          <p className={styles.kicker}>Where it began</p>
          <h2 id="origins">How did I start in this world?</h2>
          <p>
            My mum taught programming, and my first experience with a computer was in one of her classes.
            I grew up with computers at home, starting with an Amstrad CPC. I still remember connecting
            to the internet on an Intel 486 with a 28k modem.
          </p>
          <p>
            I assembled my first computer at fourteen and was repairing them by sixteen.
            People would ask me what to buy or how to fix something, and I liked being able to help.
            I knew I’d found something I wanted to keep doing.
          </p>
        </div>
        <figure className={styles.quotePanel}>
          <p className={styles.pullQuote}>Making things that other people could use <q>filled my soul</q>.</p>
          <figcaption>I used those words in my original story. The feeling has stayed with me.</figcaption>
        </figure>
      </section>

      <div className={`${styles.frame} ${styles.chapter} ${styles.paired} ${styles.ruled}`}>
        <section className={styles.prose} aria-labelledby="creation">
          <p className={styles.kicker}>The desire to create</p>
          <h2 id="creation">Learning, exploring and building</h2>
          <p>
            I enjoyed university enormously. I studied hard, and I liked the range of what I could
            explore, from mathematical analysis to building computers. At ULPGC and Rey Juan Carlos
            University I had room to try things out.
          </p>
          <p>
            Sometimes I made an exercise more complicated than my lecturers had asked for because I
            wanted to see where else I could take it. I was sometimes wrong and sometimes right.
            Both outcomes helped me learn.
          </p>
          <p>
            For my thesis I worked on how a mobile robot could better estimate how far it had moved.
            I liked the idea that a calculation could change how a machine understood its surroundings.
            I could learn how something worked, then use that knowledge to try an idea of my own.
            {' '}I shared what happened to that project in my talk{' '}
            <Link href="/speaker/balancing-developer-freedom-and-engineering-standards-in-react-native" prefetch={false}>Makers don’t need guidelines</Link>.
            {' '}That’s one of the stories I’ve shared in my <Link href="/speaker" prefetch={false}>conference talks</Link>.
          </p>
        </section>

        <section className={styles.prose} aria-labelledby="independent-thinking">
          <p className={styles.kicker}>Independent thinking</p>
          <h2 id="independent-thinking">Swimming against the current</h2>
          <p>
            I’ve always wanted to know how we know something is true. One example in my original
            story was whether cloning dinosaurs could give us more food. I enjoyed following an
            unlikely idea far enough to see what questions it raised.
          </p>
          <p>
            I could also be better at making a disagreement useful. When I
            {' '}<Link href="/blog/what-makes-a-software-engineer-excellent">wrote about a discussion over two tools at work</Link>,
            {' '}I wanted to understand what we were trying to solve and what changing tools would cost the team.
            I also noticed how much I learnt from a colleague whose first instinct was to listen with curiosity.
          </p>
          <p>
            Hearing that something was impossible often made me want to see if I could do it.
            I’m grateful to the people who challenged me and to those who encouraged me to keep exploring.
            Both helped shape how I think.
          </p>
        </section>
        <p className={`${styles.pullQuote} ${styles.transition}`}>
          A claim doesn’t become a fact just because everyone around you repeats it.
        </p>
      </div>

      <div className={`${styles.chapter} ${styles.philosophy}`}>
        <div className={`${styles.frame} ${styles.philosophyGrid}`}>
          <section className={styles.prose} aria-labelledby="perseverance">
            <p className={styles.kicker}>My personal philosophy</p>
            <h2 id="perseverance">Perseverance</h2>
            <div className={styles.mantra}>
              <span className={styles.kanji} lang="ja">忍</span>
              <span className={styles.nin}>Nin</span>
              <p>Keep going.<br />Be strong.</p>
            </div>
            <p>
              I came to 忍 through martial arts. In this context I read the character as <i>nin</i>
              {' '}and associate it with endurance and perseverance. “Keep going. Be strong.” is my
              personal mantra. It reminds me to keep learning and adapt when life takes me in
              a different direction.
            </p>
            <p>
              After recording my first podcast, I kept thinking about all the things I could have
              said better. Frustration can get me moving, and taking time to reflect or asking someone
              for perspective helps me decide where to go from there.
            </p>
            <p>
              <Link href="/blog/channeling-failure-into-success-mentoring-lessons-for-engineers">Channeling failure into success</Link>
              {' '}·{' '}<Link href="/speaker/software-engineering-mentorship-career-progression-and-burnout" prefetch={false}>Listen to the conversation</Link>
            </p>
          </section>

          <section className={styles.growthSection} aria-labelledby="continuous-growth">
            <h2 id="continuous-growth">My continuous personal growth</h2>
            <GrowthCycle />
          </section>
        </div>
      </div>

      <section className={`${styles.frame} ${styles.chapter} ${styles.paths}`} aria-labelledby="different-paths">
        <figure className={styles.teamPhoto}>
          <Image
            src={teamImage}
            {...getSiteImageDimensions(teamImage, { width: 375, height: 250 })}
            sizes="(min-width: 1200px) 500px, (min-width: 864px) 44vw, calc(100vw - 2rem)"
            alt="A group gathered around laptops at an indoor table"
            loading="lazy"
          />
          <figcaption>Working together during the June 2015 hackathon weekend.</figcaption>
        </figure>
        <div className={styles.prose}>
          <p className={styles.kicker}>Different paths, the same dream</p>
          <h2 id="different-paths">Making ideas happen</h2>
          <p>
            I started out drawn to robotics. Then I fell in love with what I could make on the web.
            At GlobalIncubator, working with people who took their ideas seriously taught me how
            much difference that first step makes. I wrote ideas down and tried them out with whatever
            I had, whether that was a website, a paper sketch or a questionnaire.
          </p>
          <p>
            I co-founded Inner Virtuoso and started Dream Maker Factory to give some of those ideas
            a place to develop. TuOcio grew out of a question about how event organisers could reach
            more people. Hackathons showed me how much a small team could build in a weekend.
            I still get to ask similar questions when I’m making something other developers can use,
            such as the open-source project GenX API.
          </p>
          <p>
            I’ve also written about
            {' '}<Link href="/blog/from-release-candidates-to-continuous-deployment-player-cashier-journey">how one team learnt to make changes with more confidence</Link>.
          </p>
          <p className={styles.relatedLinks}>
            <Link href="/projects">Explore my projects</Link>
            <span aria-hidden="true">·</span>
            <Link href="/resume">My professional journey</Link>
          </p>
        </div>
      </section>

      <section className={`${styles.frame} ${styles.chapter} ${styles.mentoring} ${styles.ruled}`} aria-labelledby="mentoring">
        <div className={styles.prose}>
          <p className={styles.kicker}>Helping others grow</p>
          <h2 id="mentoring">Becoming the mentor I wish I had</h2>
          <p>
            I mentor because I want to offer the encouragement and practical guidance I would have
            valued earlier in my own journey. Sometimes that means helping someone see a strength
            they’ve overlooked. Sometimes it means working through a problem together until they have
            enough confidence to take the next step on their own.
          </p>
          <p>
            Seeing someone find their own direction is one of the most rewarding parts of mentoring.
            I learn from how other people see things, too. That exchange is also what I enjoy about
            writing, speaking and meeting other engineers.
          </p>
          <p className={styles.relatedLinks}>
            <Link href="/mentoring">My mentoring journey</Link>
            <span aria-hidden="true">·</span>
            <Link href="/blog/strategic-mentorship-maximising-impact-with-new-joiners">What I’ve learnt about mentoring</Link>
          </p>
        </div>
        <figure className={styles.quotePanel}>
          <p className={styles.pullQuote}>I want to help others discover what they are capable of achieving.</p>
        </figure>
      </section>

      <section className={`${styles.frame} ${styles.chapter} ${styles.journey} ${styles.ruled}`} aria-labelledby="journey">
        <div className={styles.prose}>
          <p className={styles.kicker}>My journey so far</p>
          <h2 id="journey">A few milestones along the way</h2>
          <p>From discovering computers to building, learning and sharing what I know, these are some of the experiences that have shaped me.</p>
        </div>
        <ol className={styles.timeline} role="list">
          {milestones.map(({ period, title, description }) => (
            <li key={title}>
              <span className={styles.period}>{period}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${styles.chapter} ${styles.closing}`} aria-labelledby="whats-next">
        <div className={`${styles.frame} ${styles.closingStory}`}>
          <div className={styles.prose}>
            <p className={styles.kicker}>What’s next?</p>
            <h2 id="whats-next">A story still being written</h2>
            <p>
              I’m still curious. I’m still a maker. I want to make things, challenge myself and find out what’s possible.
              My ambitions have evolved, and I still want to build a better future.
            </p>
            <p>
              For me, independence means having the freedom to keep doing what I love and
              helping other people discover what they can do.
            </p>
            <p>There’s so much left to learn, create and explore.</p>
            <p className={styles.lastLine}>Challenge complete. What’s next?</p>
          </div>
          <details className={styles.exhibit}>
            <summary>See the original challenge photo</summary>
            <figure>
              <Image
                src={challengeImage}
                {...getSiteImageDimensions(challengeImage, { width: 500, height: 458 })}
                sizes={ABOUT_CHALLENGE_IMAGE_SIZES}
                alt="Eduardo with a burger, then an empty plate and a thumbs-up. The image reads ‘Challenge complete. What’s next?’"
                loading="lazy"
              />
              <figcaption>The original challenge photograph from my 2015 story.</figcaption>
            </figure>
          </details>
        </div>
      </section>
    </main>
  );
}
