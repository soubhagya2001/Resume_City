export interface ResumeSection {
  id: string;
  title: string;
  content: string;
  type: 'experience' | 'education' | 'skills' | 'projects' | 'contact';
  position: [number, number, number];
  color: string;
}

export const resumeData: ResumeSection[] = [
  {
    id: 'experience',
    title: 'Work Experience',
    content: 'Senior Software Engineer at Tech Corp (2020-Present)\n- Led a team of 5 developers\n- Improved system performance by 40%\n\nSoftware Developer at StartUp Inc (2018-2020)\n- Built scalable microservices\n- Implemented CI/CD pipelines',
    type: 'experience',
    position: [-12, 0, -5.5],
    color: '#3b82f6',
  },
  {
    id: 'skills',
    title: 'Technical Skills',
    content: 'Languages: TypeScript, JavaScript, Python, Rust\nFrameworks: React, Node.js, Three.js, Tailwind\nTools: Docker, Kubernetes, AWS, Git',
    type: 'skills',
    position: [14.5, 0, 16.5],
    color: '#10b981',
  },
  {
    id: 'projects',
    title: 'Featured Projects',
    content: '1. 3D City Resume: An interactive portfolio built with Three.js\n2. AI Chatbot: A RAG-based assistant for enterprise data\n3. Crypto Dashboard: Real-time visualization of market trends',
    type: 'projects',
    position: [-32, 0, 13],
    color: '#f59e0b',
  },
  {
    id: 'education',
    title: 'Education',
    content: 'B.S. in Computer Science\nUniversity of Technology (2014-2018)\n\nCertifications:\n- AWS Certified Solutions Architect\n- Google Cloud Professional Developer',
    type: 'education',
    position: [32, 0, -6.5],
    color: '#8b5cf6',
  },
  {
    id: 'contact',
    title: 'Get In Touch',
    content: 'Email: hello@example.com\nLinkedIn: linkedin.com/in/johndoe\nGitHub: github.com/johndoe\nTwitter: @johndoe',
    type: 'contact',
    position: [-8, 0, 37.5],
    color: '#ef4444',
  },
];
