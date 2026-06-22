export type ResumeSectionId = 'experience' | 'education' | 'skills' | 'projects' | 'contact';

export interface ResumeSection {
  id: ResumeSectionId;
  title: string;
  content: string;
  type: ResumeSectionId;
  position: [number, number, number];
  color: string;
  locationHint: string;
  rotation?: number;
}

export interface ResumeContact {
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  medium: string;
}

export interface WorkExperienceEntry {
  role: string;
  company: string;
  duration: string;
  location: string;
  responsibilities: string[];
}

export interface EducationEntry {
  degree: string;
  institution: string;
  duration: string;
  cgpa?: string;
  details: string;
}

export interface ProjectEntry {
  name: string;
  description: string;
  github: string;
  marketplace?: string;
}

export interface CertificationEntry {
  name: string;
  link: string;
}

export interface LanguageEntry {
  language: string;
  proficiency: string;
}

export interface ResumeProfile {
  name: string;
  title: string;
  experienceSummary: string;
  contact: ResumeContact;
  workExperience: WorkExperienceEntry[];
  education: EducationEntry[];
  skills: string[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  languages: LanguageEntry[];
}

export const resumeProfile: ResumeProfile = {
  name: 'Soubhagya Prusty',
  title: 'Trainee Software Engineer',
  experienceSummary:
    'Engineer with 1.3 years of experience in developing and maintaining scalable applications. Passionate about AI, clean code, problem-solving, and continuous learning.',
  contact: {
    email: 'soubhagyaprusty36@gmail.com',
    phone: '+91 7683870290',
    location: 'Bangalore, India',
    linkedin: 'https://linkedin.com/in/soubhagya-prusty-5424811b6',
    github: 'https://github.com/soubhagya2001',
    medium: 'https://medium.com/@soubhagyaprusty36',
  },
  workExperience: [
    {
      role: 'Trainee Engineer',
      company: 'Axcend Automation & Software Solutions Pvt Ltd',
      duration: '07/2024 - Present',
      location: 'Bangalore',
      responsibilities: [
        'Developed backend services using Node.js and automated AutoCAD Electrical workflows',
        'Worked on data handling and integration with automation systems',
        'Contributed to AI-based R&D projects for customer demonstrations and pre-sales',
        'Developed automation applications and industrial dashboards using Ignition',
        'Collaborated with cross-functional teams for real-time scalable solutions',
        'Worked with MySQL and MsSQL',
      ],
    },
    {
      role: 'Ignition Developer Intern',
      company: 'Axcend Automation & Software Solutions Pvt Ltd',
      duration: '01/2024 - 05/2024',
      location: 'Bangalore',
      responsibilities: [
        'Developed automation applications and industrial dashboards using Ignition',
        'Built modules for user management',
        'Used MySQL for data management',
      ],
    },
  ],
  education: [
    {
      degree: 'Master in Computer Applications',
      institution: 'Pondicherry University',
      duration: '12/2022 - 05/2024',
      cgpa: '9.64',
      details: 'Strong foundation in OS, DBMS, Networking, and core computer science concepts',
    },
    {
      degree: 'Bachelor of Science (Mathematics Hons.)',
      institution: 'Govt. Autonomous College, Rourkela, Odisha',
      duration: '08/2019 - 04/2022',
      details: 'Developed analytical and problem-solving skills with a strong mathematical foundation',
    },
  ],
  skills: ['Node.js', 'REST API', 'Postman', 'AI', 'n8n', 'RAG', 'JavaScript', 'Ignition', 'MySQL', 'MsSQL'],
  projects: [
    {
      name: 'Nucleus Shell',
      description:
        'JavaScript-based shell application supporting PowerShell and CMD execution, integrated with Gemini AI for intelligent task automation',
      github: 'https://github.com/soubhagya2001/Nucleus-Shell',
    },
    {
      name: 'Tailwind Search',
      description:
        'VS Code extension for searching Tailwind CSS classes with in-editor documentation access (450+ installs)',
      marketplace: 'https://marketplace.visualstudio.com/items?itemName=SoubhagyaPrusty.tailwind-search',
      github: 'https://github.com/soubhagya2001/tailwind-search',
    },
    {
      name: 'Hand Gesture Controlled Games',
      description:
        'Python application using OpenCV, MediaPipe, and Pygame to control mouse via gestures and includes a custom-built game',
      github: 'https://github.com/soubhagya2001/gesture-controller-python',
    },
  ],
  certifications: [
    {
      name: 'Gen AI Academy',
      link: 'https://certificate.hack2skill.com/user/GenAI5-28M/2025H2S04GENAI A00581',
    },
    {
      name: 'HackerRank Python (Basic)',
      link: 'https://www.hackerrank.com/certificates/49f7879f7d7a',
    },
    {
      name: 'HackerRank SQL (Basic)',
      link: 'https://www.hackerrank.com/certificates/ba0135c8fe2f',
    },
    {
      name: 'HackerRank SQL (Intermediate)',
      link: 'https://www.hackerrank.com/certificates/1895cc239710',
    },
  ],
  languages: [
    { language: 'Odia', proficiency: 'Full Professional Proficiency' },
    { language: 'English', proficiency: 'Full Professional Proficiency' },
    { language: 'Hindi', proficiency: 'Full Professional Proficiency' },
  ],
};

function toBulletLines(values: string[]) {
  return values.map((value) => `- ${value}`).join('\n');
}

const experienceContent = [
  resumeProfile.experienceSummary,
  '',
  ...resumeProfile.workExperience.map((entry) =>
    [
      `${entry.role} | ${entry.company}`,
      `${entry.duration} | ${entry.location}`,
      toBulletLines(entry.responsibilities),
    ].join('\n'),
  ),
].join('\n\n');

const educationContent = resumeProfile.education
  .map((entry) => {
    const cgpaLine = entry.cgpa ? `CGPA: ${entry.cgpa}\n` : '';
    return `${entry.degree}\n${entry.institution}\n${entry.duration}\n${cgpaLine}${entry.details}`.trim();
  })
  .join('\n\n');

const skillsContent = [
  'Core Skills:',
  toBulletLines(resumeProfile.skills),
  '',
  'Certifications:',
  toBulletLines(resumeProfile.certifications.map((entry) => `${entry.name} | ${entry.link}`)),
  '',
  'Languages:',
  toBulletLines(resumeProfile.languages.map((entry) => `${entry.language} - ${entry.proficiency}`)),
].join('\n');

const projectsContent = resumeProfile.projects
  .map((entry) => {
    const links = [entry.github, entry.marketplace].filter(Boolean).join(' | ');
    return `${entry.name}\n${entry.description}${links ? `\n${links}` : ''}`;
  })
  .join('\n\n');

const contactContent = [
  `${resumeProfile.name} | ${resumeProfile.title}`,
  '',
  `Email: ${resumeProfile.contact.email}`,
  `Phone: ${resumeProfile.contact.phone}`,
  `Location: ${resumeProfile.contact.location}`,
  '',
  `LinkedIn: ${resumeProfile.contact.linkedin}`,
  `GitHub: ${resumeProfile.contact.github}`,
  `Medium: ${resumeProfile.contact.medium}`,
].join('\n');

export const resumeData: ResumeSection[] = [
  {
    id: 'experience',
    title: 'Work Experience',
    type: 'experience',
    content: experienceContent,
    // West lane, beside TECH HQ and near the CITY ROUTE signboard.
    position: [-16, 0, -11],
    color: '#0ea5e9',
    locationHint: 'Beside TECH HQ and west of the central crossroads.',
  },
  {
    id: 'education',
    title: 'Education',
    type: 'education',
    content: educationContent,
    // East inner block, close to HOME and the RING ROAD GUIDE signboard.
    position: [14, 0, 12],
    color: '#f59e0b',
    locationHint: 'Near HOME and just south-east of the center roads.',
  },
  {
    id: 'skills',
    title: 'Technical Skills',
    type: 'skills',
    content: skillsContent,
    // Outer south-east clearing, away from the denser city core.
    position: [42, 0, 30],
    color: '#22c55e',
    locationHint: 'Outer south-east clearing near the city edge.',
    rotation: Math.PI,
  },
  {
    id: 'projects',
    title: 'Featured Projects',
    type: 'projects',
    content: projectsContent,
    // South-west park side, near WEST BLOCK routes and the duck fountain.
    position: [-27, 0, -30],
    color: '#a855f7',
    locationHint: 'Near the park landmark in the south-west side.',
  },
  {
    id: 'contact',
    title: 'Contact',
    type: 'contact',
    content: contactContent,
    // Southern district, right next to the SOUTH DISTRICT wayfinding board.
    position: [6, 0, 36],
    rotation: Math.PI / 2,
    color: '#ef4444',
    locationHint: 'Close to SOUTH DISTRICT board and the south boundary road.',
  },
];
