export interface Experience {
  startDate: string;
  endDate: string;
  company: string;
  position: string;
  description: string;
  // The Short view: two or three plain-text outcomes taken from the role's own description.
  highlights?: string[];
  website?: string;
  // An internal page about the role, linked from its title in place of the external website.
  href?: string;
  logo?: string;
  // A light-on-dark variant, for logos that disappear on the dark tile.
  logoDark?: string;
  logoAlt?: string;
  technologies?: string[];
  // Degrees and university projects, listed under Education rather than in the work timeline.
  education?: boolean;
  // Work held alongside employment, such as mentoring: on the timeline, but not an employer.
  alongside?: boolean;
}

export const experienceList: Experience[] = [
    {
        startDate: 'March 2025',
        endDate: 'Present',
        company: 'Super (formerly Happening/Superbet)',
        position: 'Senior Frontend Engineer, Payments at Scale / Player Cashier / Transact',
        website: 'https://www.super.xyz/',
        logo: '/images/companies/super-logo.webp',
        logoAlt: 'Super',
        description: `<ul>
<li>Led frontend delivery for Player Cashier, the embedded payment UI powering deposit and withdrawal journeys across web, native apps, Android WebView, iOS WebView, and mobile web.</li>
<li>Drove the migration from release candidates to continuous deployment, improving release confidence through feature flags, validation gates, rollout automation, and production-safe delivery practices.</li>
<li>Led the Checkout.com card payments integration for Romania, coordinating with <a href="https://www.comtrade.com/" rel="nofollow noopener noreferrer" target="_blank">Comtrade</a> and enabling an estimated €260K/month cost saving.</li>
<li>Led cross-squad collaboration for IBAN verification with Authologic across the Transact tribe, enabling customers in Poland to safely verify their bank accounts.</li>
<li>Owned critical iframe and native integration boundaries across host apps, backend APIs, feature flags, payment providers, redirects, and frontend state.</li>
<li>Defined outside-in testing for payment flows using Vitest and MSW.js, covering customer-visible journeys, API contracts, host adapters, provider handoffs, and WebView-specific risks.</li>
<li>Helped evolve frontend delivery on AWS infrastructure, including S3, CloudFront, Terraform, progressive rollout, hosted zones, and operational runbooks.</li>
<li>Improved reliability across high-risk payment journeys, including Android WebView redirects, oversized cookies, CloudFront cache-poisoning protection, and runtime initialisation safety.</li>
</ul>`,
        highlights: [
            'Led frontend delivery for Player Cashier, the embedded payment UI behind deposits and withdrawals across web, native apps, WebViews and mobile web.',
            'Led the Checkout.com card payments integration for Romania, enabling an estimated €260K/month cost saving.',
            'Drove the move from release candidates to continuous deployment with feature flags, validation gates and rollout automation.',
        ],
        technologies: ['Vue.js', 'TypeScript', 'Vite', 'AWS infrastructure', 'Vitest & MSW.js'],
    },
    {
        startDate: 'October 2023',
        endDate: 'Present',
        company: 'The Mentoring Club & ADPList.org',
        href: '/mentoring',
        alongside: true,
        position: 'Certified Mentor',
        logo: '/images/mentor-profile/adplist-logo-light.png',
        logoDark: '/images/mentor-profile/adplist-logo-dark.png',
        description: `<ul>
<li>Fostered collaboration and knowledge-sharing among team members.</li>
<li>Leveraged technical expertise to assist in problem-solving.</li>
<li>Contributed to the overall success and growth of each team member in a motivating career environment.</li>
</ul>`,
        highlights: [
            'Mentor engineers on career growth and technical problems through The Mentoring Club and ADPList.',
            'Ranked by ADPList among its top 10 front-end mentors worldwide for January to March 2026.',
        ],
        technologies: [],
    },
    {
        startDate: 'June 2024',
        endDate: 'December 2024',
        company: 'OakNorth',
        position: 'Staff Frontend Engineer',
        logo: '/images/companies/oaknorth-logo.webp',
        description: `<ul>
<li>Led the Design System transformation to increase adoption and time to market.</li>
<li>Provided specialised expertise to solve unsolvable problems from the existing engineering team.</li>
<li>Mentored and sponsored technical initiatives.</li>
</ul>`,
        highlights: [
            'Led the Design System transformation to increase adoption and time to market.',
            'Provided specialised expertise to solve problems the existing engineering team could not.',
        ],
        technologies: ['React', 'React Native', 'TypeScript', 'TanStack', 'Vite', 'Cypress', 'TanStack Query', 'NextJS'],
    },
    {
        startDate: 'November 2020',
        endDate: 'June 2024',
        company: 'Skimlinks',
        position: 'Principal Software Engineer',
        logo: '/images/companies/skimlinks-logo.png',
        description: `<ul>
<li>Led the frontend team through a transition period, providing guidance, support, and mentorship to ensure continuity and efficiency in project delivery.</li>
<li>Collaborated closely with cross-functional teams, including product management and stakeholders, to define and prioritise the quarterly roadmap, aligning technical efforts with business objectives.</li>
<li>Championed continuous improvement initiatives in Frontend development processes, tools, and technologies, driving innovation and efficiency across the team.</li>
<li>Delegated tasks and responsibilities effectively, empowering team members to take ownership of specific work areas while fostering a collaborative and supportive work environment.</li>
<li>Re-architected a critical Chrome extension, transitioning from Redux to an event-driven model to enhance performance and scalability, and implemented a bloom filter to reduce payload size and requests, improving user experience.</li>
<li>Supported the company's geographical expansion by introducing internationalisation, timezone, and currency support across all platforms.</li>
<li>Led the successful incorporation of TypeScript across five projects, impacting hundreds of components.</li>
<li>Developed and maintained an affiliation script with over 100 million monthly clicks, ensuring cross-browser compatibility, including legacy support for IE8 across multiple regions.</li>
</ul>`,
        highlights: [
            'Led the frontend team through a transition period and set its quarterly roadmap with product and stakeholders.',
            'Re-architected a critical Chrome extension from Redux to an event-driven model, with a bloom filter to cut payload size and requests.',
            'Maintained an affiliation script with over 100 million monthly clicks, and brought TypeScript to five projects.',
        ],
        technologies: ['Vanilla JS', 'React', 'Redux', 'Chrome extension', 'TypeScript', 'Jest', 'Cypress', 'TanStack Query', 'NextJS'],
    },
    {
        startDate: 'May 2020',
        endDate: 'October 2020',
        company: 'Beacon',
        position: 'Senior Software Engineer',
        logo: '/images/companies/beacon-supply-chain-logo.webp',
        description: `<ul>
<li>Developed Beacon's payment solution, overseeing frontend implementation and managing a remote team in India.</li>
<li>Collaborated with stakeholders to align technical efforts with business objectives.</li>
<li>Achieved successful delivery, driving revenue growth and user satisfaction.</li>
</ul>`,
        highlights: [
            "Developed Beacon's payment solution, overseeing the frontend and managing a remote team in India.",
            'Delivered it successfully, driving revenue growth and user satisfaction.',
        ],
        technologies: ['React', 'Redux', 'TypeScript', 'React Testing Library', 'Cypress'],
    },
    {
        startDate: 'November 2018',
        endDate: 'April 2020',
        company: 'Moneyfarm',
        position: 'Senior Frontend Engineer',
        logo: '/images/companies/moneyfarm-logo.png',
        description: `<ul>
<li>Led Frontend Architecture within a team of seven engineers</li>
<li>Migrated legacy Groovy pages into React</li>
<li>Moved from Nginx to AWS CloudFront</li>
<li>Optimised developer experience through improving tooling and processes</li>
<li>Moved from Microfrontend into Monorepositories</li>
<li>Board member and contributor of API gateway to enable third-party integrations.</li>
<li>Implemented effective JWT token expiration management</li>
<li>Delivered best practices for API design</li>
<li>Built and mentored in contract testing through swagger contracts</li>
</ul>`,
        highlights: [
            'Led frontend architecture within a team of seven engineers.',
            'Migrated legacy Groovy pages to React and moved hosting from Nginx to AWS CloudFront.',
            'Contributed to the API gateway that opened the platform to third-party integrations.',
        ],
        technologies: ['React', 'Redux', 'TypeScript', 'Angular 1', 'Angular 2', 'Jest', 'Cypress'],
    },
    {
        startDate: 'November 2016',
        endDate: 'November 2018',
        company: 'Zalando',
        position: 'Frontend Developer',
        logo: '/images/companies/zalando-logo.png',
        description: `<ul>
<li>Responsible for a team of five engineers for the career.zalando.com</li>
<li>Zonar - Led Frontend project to support internal 30K evaluations every cycle, creating a platform with end-to-end responsibility from feedback collection cycles to outcome memo decisions from the PRC committee, including development tools that will help towards personal and professional growth</li>
<li>CEP - Led the development of the first UI platform for CEP (Courier, Express and Parcel Services) to enable straightforward setup of warehouses, carriers and management of steering cases</li>
<li>Built CI/CD on Jenkins using Groovy, equivalent today to Jenkins X</li>
</ul>`,
        highlights: [
            'Responsible for a team of five engineers working on career.zalando.com.',
            'Led the frontend of Zonar, the internal platform behind 30K performance evaluations every cycle.',
            'Led the first UI platform for courier, express and parcel services, from warehouse and carrier setup to steering cases.',
        ],
        technologies: ['React', 'Redux', 'TypeScript', 'Ant Design', 'Material UI', 'Groovy'],
    },
    {
        startDate: 'March 2016',
        endDate: 'October 2016',
        company: 'Ocado',
        position: 'Frontend Developer',
        logo: '/images/companies/ocado-technology-logo.webp',
        description: `<ul>
<li>Support the development of a Whitelabel B2C platform for grocery retail called OSP, with Morrisons as our first customer.</li>
<li>Successfully delivered the Minimum Viable Product (MVP) for customers.</li>
<li>Collaborated with designers to build a design system, facilitating fast integration and customizable UI.</li>
<li>Mentored the team on unit testing and acceptance testing using Jasmine and SinonJS.</li>
</ul>`,
        highlights: [
            'Helped build OSP, a white-label grocery platform, and delivered its MVP with Morrisons as the first customer.',
            'Built a design system with designers for fast integration and customisable UI.',
        ],
        technologies: ['BackboneJS', 'React', 'Redux', 'Jasmine', 'SinonJS', 'Tailor Design system'],
    },
    {
        // The owner's own company, run alongside Time Inc UK and then full time until Ocado.
        startDate: 'October 2014',
        endDate: 'March 2016',
        company: 'Dream Maker Factory',
        position: 'Founder',
        href: '/projects#dream-maker-factory',
        logo: '/images/companies/dream-maker-factory.webp',
        description: `<ul>
<li>Founded Dream Maker Factory in London, my own company for turning new business ideas into products, first alongside my role at Time Inc UK and then full time.</li>
<li>Built and ran <a href="/projects#tuocio">TuOcio.org</a>, an event platform that helped organisers manage promotion, discovery and attendance.</li>
<li>Launched EventBuddy, now Emotour, in Oxford in 2014: a mobile product for discovering local events.</li>
<li>Started a second venture to bring high-potential talent to the UK and help them find the job they wanted.</li>
<li>None of the products reached enough revenue to sustain the company, so in March 2016 I returned to product engineering at Ocado.</li>
</ul>`,
        highlights: [
            'Founded my own company in London and built its products, including the TuOcio.org event platform and EventBuddy, now Emotour.',
            'None of the products reached enough revenue to sustain the company, so in 2016 I returned to product engineering.',
        ],
        technologies: ['HTML', 'JavaScript', 'Product development', 'User research'],
    },
    {
        startDate: 'August 2014',
        endDate: 'November 2015',
        company: 'Time Inc UK',
        position: 'Web developer',
        logo: '/images/companies/time-inc-uk.png',
        description: "<p>During my time in Time Inc UK (Previously Time & Warner). "
        + "I will be able to participate in project as housetohome.co.uk and theroomedit.com. </p>"
        + "<p>As web developer role I had the opportunity to focus more in "
        + "Frontend in this period of my career than Backend development in a "
        + "proportion 75% and 25%. I got the opportunity to improve my SEO "
        + "skills and test how impact and improve a website as housetohome "
        + "with over 15 million pageviews a month. I've been responsible "
        + "to do most of the new redesign on this website.</p>"
        + "<p>Additionally, I've been involved in the creation of a new "
        + "product for this company called theroomedit.com which is responsive "
        + "site across all range of device where I played a full stack role "
        + "where a large range of tasks from develop templates and view to "
        + "parse the model skeleton to parse the response from our Drupal API "
        + "to our Laravel frontend models.</p>",
        highlights: [
            'Led most of the redesign of housetohome.co.uk, a site with over 15 million pageviews a month, and improved its SEO.',
            'Played a full-stack role building theroomedit.com, a responsive product connecting a Drupal API to Laravel frontend models.',
        ],
        technologies: ['SEO', 'Frontend', 'Backend', 'Drupal', 'Laravel', 'HTML', 'CSS', 'JavaScript'],
    },
    {
        startDate: 'February 2012',
        endDate: 'April 2014',
        company: 'GlobalIncubator',
        position: 'Web developer',
        logo: '/images/companies/global-incubator.png',
        description: '<p>I was responsible to develop new technologies to '
        + 'give support to our virtual incubation as well to provide a platform '
        + 'that allows them to collect data for business intelligence called Q-apps.</p>'
        + '<p>Therefore I was mainly oriented to develop backend structure '
        + 'using technologies as Threads, APC, Memcache, Semaphore, etc. I put '
        + 'in place a solution that is still working today based in PHP '
        + 'language. </p><p> However, as you can realise a good backend '
        + 'platform needs also an optimised frontend client. Therefore I had the '
        + 'opportunity to develop parts of the frontend of Q-apps applications '
        + 'that is a complex system that allow to collect, process and view '
        + 'results in real-time. In order to do such requirement, one of tasks '
        + 'were to implement a results view that I create a complex filter '
        + 'system in JavaScript that allow to the user change dynamically '
        + 'what filters they want to see. Basically high configurable filter '
        + 'system based in the questions, types and data that you have in your '
        + 'Q-app.</p>',
        highlights: [
            'Built the PHP backend of Q-apps, a platform that collects, processes and shows business-intelligence data in real time.',
            'Built its configurable JavaScript results filters, driven by the questions, types and data of each Q-app.',
        ],
        technologies: ['PHP', 'Threads', 'APC', 'Memcache', 'Semaphore', 'JavaScript', 'Frontend', 'Backend'],
    },
    {
        startDate: 'October 2011',
        endDate: 'July 2012',
        company: 'Rey Juan Carlos University',
        education: true,
        position: 'Master in Computer graphics, games and virtual reality',
        logo: '/images/companies/rey-juan-carlos-university.png',
        description:
         '<p>The overall objective of University / Master in Computer Graphics, '
        + 'Games and Virtual Reality is currently providing training and quality '
        + 'in video games, animation, physics simulation and virtual reality, '
        + 'both technological and methodological aspects of implementation.</p>',
        technologies: ['Computer Graphics', 'Games', 'Virtual Reality', 'Animation', 'Physics Simulation'],
    },
    {
        startDate: 'May 2011',
        endDate: 'December 2011',
        company: 'Canarias 7 Digital',
        position: 'Junior Web developer',
        logo: '/images/companies/canarias-7-digital.png',
        // Two consecutive contracts, May to September and September to December 2011.
        description: '<p>Contract to develop '
        + '<a href="https://gestaltcanarias.es/" rel="nofollow noopener noreferrer" target="_blank">Gestalt Canarias website</a>. '
        + 'I started my professional career as a web developer '
        + 'creating full sites in Symfony 1.0 and 1.4 where I was responsible to '
        + 'deliver a full website based on a design provided by the company. '
        + 'For this task, I got involved with HTML, CSS, JAVASCRIPT and PHP '
        + 'technologies including javascript and symfony plugins to allow '
        + 'a really basic CMS that they still using today The support I '
        + 'provided was 6 months for changes.</p>'
        + '<p>Contract to develop '
        + '<a href="https://monicavieira.com/" rel="nofollow noopener noreferrer" target="_blank">Monica Vieira</a>. '
        + 'My second contract for Canarias 7 Digital to develop a new website. '
        + 'I created this one using Symfony 1.4 based in a new design provided from Canarias 7 Digital. '
        + 'As my previous contract with them, I implemented a full website using '
        + 'HTML, CSS, JAVASCRIPT and PHP technologies including javascript '
        + 'and symfony plugins to allow with a backend management that '
        + 'allow a basic CMS. The support I provided was 6 months for changes.</p>',
        highlights: [
            'Built two complete websites in Symfony, Gestalt Canarias and Monica Vieira, each with a basic CMS and six months of support.',
        ],
        technologies: ['Symfony 1.0', 'Symfony 1.4', 'HTML', 'CSS', 'JavaScript', 'PHP', 'CMS'],
    },
    {
        startDate: 'June 2009',
        endDate: 'April 2011',
        company: 'University of Las Palmas de Gran Canaria',
        education: true,
        position: '<a href="https://web.archive.org/web/20130622173028/http://berlioz.dis.ulpgc.es/roc-siani/publicaciones-principal/pdfs/memoria-pfc-eduardo-aparicio-cardenes-jul-2011.pdf" rel="nofollow noopener noreferrer" target="_blank">Odometry error reduction in a mobile robot using scan matching algorithms based in laser sensor range</a>',
        logo: '/images/companies/ulpgc.png',
        description: '<p>The MbICP is a variant of the ICP algorithm (Iterative '
        + 'Closest Point). This method has aim to correct the error caused by '
        + 'external odometry errors are not reflected Robot in encoders '
        + 'such as: landslides on wheels, rounding errors, etc. For It employs '
        + 'measurements of range sensor (laser) whose measurements have high '
        + 'accuracy within its operating range giving a negligible level of '
        + 'noise, which favors dimension of the problem.</p>',
        technologies: ['Robotics', 'ICP Algorithm', 'Laser Sensors', 'Odometry', 'Error Reduction'],
    },
    {
        startDate: 'August 2008',
        endDate: 'May 2009',
        company: 'Mirada PLC',
        position: 'Junior Software developer',
        logo: '/images/companies/mirada-plc.png',
        description: '<p>I started my professional career in my last year '
        + 'of university as a Junior Developer in C++ under Eclipse IDE. </p>'
        + '<p>My role were developing next graphic interface for the new platform '
        + 'of ONO capturing the data from the stream for the satellite using '
        + 'them API and render this subsequence of data in a Grid view where '
        + 'the client can see the television schedule for all the channels.</p>'
        + '<p>We compiled using Cross compiling in Code Warrior for decoder '
        + 'devices provided from ONO, project that still currently in our homes '
        + 'today when we contract our paid television.</p>',
        highlights: [
            "Developed in C++ the TV guide grid for ONO's new set-top box platform, cross-compiled for its decoders.",
        ],
        technologies: ['C++', 'Eclipse', 'Cross-compiling', 'Code Warrior', 'Graphical Interfaces'],
    },
    {
        startDate: 'October 2003',
        endDate: 'July 2008',
        company: 'University of Las Palmas de Gran Canaria',
        education: true,
        position: 'Software Engineer',
        logo: '/images/companies/ulpgc.png',
        description: '<p>I developed as a Software Engineer with knowledge in '
        + 'artificial intelligence, robotics, programming and a long list of '
        + 'skills to be ready to become a Software architect. From the beginning, '
        + 'I studied every signature with a big passion to be ready for a good '
        + 'professional career. If you want to know more about what I studied '
        + 'here please enter in the '
        // The study plan page has gone and no archived copy exists, so its name stays as plain text.
        + 'ULPGC university plan</p>',
        technologies: ['Robotics', 'Programming', 'Software Engineering'],
    },
];
