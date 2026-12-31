import type { ProfileConfig } from '@/lib/profile-data';

export const backendProfile: ProfileConfig = {
  title: 'Backend Developer',
  description: 'Backend Developer Profile',
  openGraphImage: '/images/profiles/backend-profile-490px.webp',
  linkedInUrl: 'https://www.linkedin.com/in/eacardenes',
  introduction: [
    'I did backend developments as web developer for many years and I\'m still doing sometimes when it\'s required. It\'s a part of myself to try to achieve the best result possible doing when need to be done. I\'ve involved in this area for the last five years sometimes as a contractor, a employee and others in my personal projects. I understand well how the back end works and how to build it from scratch.',
    'Also, if I currently want to specialize as frontend developer, I can provide experience and vision to develop together a great platform that helps us to achieve our goal together.',
    'Consequently, I like to do backend work as well as frontend because all it\'s about this WWW world that I have passion about it. Therefore I won\'t hesitate to get involved myself when you ask me for. Here is my backend background so i hope you find useful because it\'s a great complement for a frontend developer have comprehesion and understanding the language the backend developers speaks.'
  ],
  strengths: [
    {
      title: 'Languages',
      description: `<p>I have been working with PHP for the last five years, more specifically I swapped from PHP4 to PHP5 three years ago. I got strong experience developing complex PHP systems using OOP, design patterns and MVC architecture to maximize performance and maintainability</p><p>Additionally, I began working with MySQL and other databases two years ago, mostly in MySQL for data storage and JSON for REST communications because it has better capabilities from my point of view.</p>`,
      imgUrl: '/images/backend/languages.jpg',
    },
    {
      title: 'Frameworks & Tools',
      description: `<p>Across all these five years of development, I got the opportunity to learn multiple frameworks and tools that help me to do my job. Mainly, I use in my daily basics Laravel and Symfony</p><p>However, I got wide experience with performance and testing elements as Composer, PHPUnit, etc. <strong>from creating REST APIs to defining modules that load on demand</strong>, going through use templates and AJAX requests</p><p>Recently, I started with some experiments with microservices and Docker a few months ago that you can see examples in my GitHub.</p>`,
      imgUrl: '/images/backend/frameworks.jpg',
    },
    {
      title: 'Database & APIs',
      description: `<p>These elements are key in the current developments to be a good backend developer. I understood the importance from my experience in various companies where we tested every change impact in performance and scalability basing our measures in tools like New Relic, MySQL Workbench and Postman.</p><p>All these knowledges I acquired in these companies, it allows me to put in place changes for backend systems to handle data properly and efficiently. In addition to use REST APIs that improve communication between systems.</p>`,
      imgUrl: '/images/backend/comunications-rest-api.jpg',
    },
    {
      title: 'Performance & Security',
      description: `<p>This is key for the success of your backend system. I have been working for last four years to find how to improve every single detail in order to get the best performance possible for the system because a one second of delay could cost you a client</p><p>Optimize database queries, implement caching strategies, reduce the number of requests are some of the considerations to do when you are optimizing your backend.</p><p>However, I will study what are your necessities because I won't shoot a mosquito with a cannon, easy solution could work better in some cases</p>`,
      imgUrl: '/images/backend/performance.jpg',
    },
    {
      title: 'Testing & Deployment',
      description: `<p>I forgot this one for many years because in most of the cases because it wasn't a priority in the backend. It was enough using tools as New Relic, MySQL Workbench and Selenium to test our systems.</p><p>However, I started to use PHPUnit with Unit testing around a year ago to verify our class expected behaviour were working properly and I rediscovered how important is having a testing to avoid small issues when you are in a team or you revisit a file after some time.</p><p>Therefore, I decided to spend some time learning new techniques useful for future projects</p>`,
      imgUrl: '/images/backend/testing-debuging.jpg',
    },
  ],
};
