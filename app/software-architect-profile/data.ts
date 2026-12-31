import type { ProfileConfig } from '@/lib/profile-data';

export const softwareArchitectProfile: ProfileConfig = {
  title: 'Software Architect',
  description: 'Software Architect Profile',
  openGraphImage: '/images/profiles/software-architect-profile-490px.webp',
  linkedInUrl: 'https://www.linkedin.com/in/eacardenes',
  introduction: [
    'I have been working on software architecture for the last five years, more specifically I focused on scalable architectures and microservices three years ago. I got strong experience designing complex systems using design patterns, SOLID principles and clean architecture to maximize maintainability and scalability.',
    'Additionally, I began working with cloud platforms and containerization two years ago, mostly in AWS for infrastructure and Docker for deployment because it has better capabilities from my point of view.',
    'Consequently, I like to do software architecture work because all it\'s about this software development world that I have passion about it. Therefore I won\'t hesitate to get involved myself when you ask me for. Here is my software architecture background so i hope you find useful because it\'s a great complement for a developer have comprehension and understanding the language the software architects speaks.'
  ],
  strengths: [
    {
      title: 'System Design',
      description: `<p>I have been working on system design for the last five years, more specifically I focused on scalable architectures and microservices three years ago. I got strong experience designing complex systems using design patterns, SOLID principles and clean architecture to maximize maintainability and scalability</p><p>Additionally, I began working with cloud platforms and containerization two years ago, mostly in AWS for infrastructure and Docker for deployment because it has better capabilities from my point of view.</p>`,
      imgUrl: '/images/software-architect/architect-definition.jpg',
    },
    {
      title: 'Methodologies & Processes',
      description: `<p>Across all these five years of development, I got the opportunity to learn multiple methodologies and processes that help me to deliver high-quality software. Mainly, I use in my daily basics Agile and Scrum methodologies</p><p>However, I got wide experience with DevOps and CI/CD elements as Jenkins, GitLab CI, etc. <strong>from creating automated pipelines to defining deployment strategies</strong>, going through use monitoring and logging tools</p><p>Recently, I started with some experiments with Kubernetes and service mesh a few months ago that you can see examples in my GitHub.</p>`,
      imgUrl: '/images/software-architect/scrum-methodology.jpg',
    },
    {
      title: 'Development Lifecycle',
      description: `<p>These elements are key in the current developments to be a good software architect. I understood the importance from my experience in various companies where we tested every architectural decision impact in performance and maintainability basing our measures in tools like New Relic, Prometheus and Grafana.</p><p>All these knowledges I acquired in these companies, it allows me to put in place architectural decisions for systems to handle growth properly and efficiently. In addition to use best practices that improve code quality and team productivity.</p>`,
      imgUrl: '/images/software-architect/software-architect-development-steps.jpg',
    },
    {
      title: 'Performance & Scalability',
      description: `<p>This is key for the success of your software architecture. I have been working for last four years to find how to improve every single detail in order to get the best performance possible for the system because a one second of delay could cost you a client</p><p>Optimize database design, implement caching strategies, reduce the number of requests are some of the considerations to do when you are optimizing your architecture.</p><p>However, I will study what are your necessities because I won't shoot a mosquito with a cannon, easy solution could work better in some cases</p>`,
      imgUrl: '/images/software-architect/website-technology.jpg',
    },
    {
      title: 'Testing & Quality Assurance',
      description: `<p>I forgot this one for many years because in most of the cases because it wasn't a priority in the architecture. It was enough using tools as New Relic, Prometheus and Grafana to monitor our systems.</p><p>However, I started to use automated testing with Unit testing around a year ago to verify our architectural decisions expected behaviour were working properly and I rediscovered how important is having a testing to avoid small issues when you are in a team or you revisit a file after some time.</p><p>Therefore, I decided to spend some time learning new techniques useful for future projects</p>`,
      imgUrl: '/images/software-architect/architect-definition.jpg',
    },
  ],
};
