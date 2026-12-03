import { bookingEvidence, mentoringExcellenceLetter } from '@/lib/mentoring/evidence';

export const mentorPlatforms = [
  {
    id: "adplist",
    name: "ADPList",
    url: bookingEvidence.adplist.href,
    logo: "/images/mentor-profile/adplist-logo-light.png",
    logoWidth: 160,
    description: "Global mentoring platform for tech professionals. Book a session with me on ADPList.",
    bookingWidget: `<section style=\"height: 560px; box-shadow: rgba(142, 151, 158, 0.15) 0px 4px 19px 0px; border-radius: 16px; overflow: hidden; width: 100%; max-width: 650px;\"><iframe src=\"https://adplist.org/widgets/booking?src=eduardo-dev\" title=\"Book a Session\" width=\"100%\" height=\"100%\" loading=\"lazy\" style=\"border: 0px;\"></iframe></section>`
  },
  {
    id: "mentoring-club",
    name: "Mentoring Club",
    url: bookingEvidence["mentoring-club"].href,
    logo: "/images/mentor-profile/mentoring-club-logo-light.png",
    logoWidth: 120,
    description: "Mentoring Club connects mentors and mentees worldwide. See my profile and reviews."
  }
] as const;

const { file, description, preview } = mentoringExcellenceLetter;
export const certificate = { file, description, preview };

export const intro = [
  `<p>I'm Eduardo, and I'm thrilled to be your mentor on this exciting journey in frontend development. With a passion for creating seamless user experiences, I bring 15 years of experience in mastering HTML, CSS, and JavaScript, with expertise in React, Webpack, chrome extensions and much more.</p>`,
  `<p>As your mentor, my goal is to guide you through the essentials of frontend development, helping you excel in core skills, frameworks, responsive design, collaboration using version control, and optimizing website performance. Let's work together to elevate your skills and create impactful, user-centric solutions.</p>`,
  `<p>Looking forward to a collaborative and enriching mentoring experience!</p>`,
  `<strong>My Mentoring Topics</strong>`,
  `<ul>
    <li><strong>Core Skills:</strong> Master HTML, CSS, and modern JavaScript.</li>
    <li><strong>Technology Library Proficiency:</strong> React, Webpack, NextJS</li>
    <li><strong>Responsive Design:</strong> Build adaptable layouts for diverse devices.</li>
    <li><strong>Version Control and Collaboration:</strong> Efficient use of Git and collaborative workflows.</li>
    <li><strong>Performance and Optimization:</strong> Enhance website performance through optimization.</li>
    <li><strong>Testing:</strong> Unit tests and end-to-end testing. Cypress, Enzyme, Jest</li>
  </ul>`
];
