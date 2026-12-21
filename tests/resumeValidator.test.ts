import { describe, it, expect } from 'vitest';
import { validateResume } from '@/lib/analysis/resumeValidator';

const softwareResume = `
John Doe
john.doe@example.com | +91-9876543210 | Bengaluru, Karnataka
linkedin.com/in/johndoe | github.com/johndoe

PROFESSIONAL SUMMARY
Senior Software Engineer with 5+ years of experience building scalable web applications and leading engineering teams.

WORK EXPERIENCE
Senior Software Engineer | TechCorp India | 2020 - Present
- Led a team of 5 engineers to build REST APIs using Spring Boot, AWS, and Kubernetes.
- Reduced API latency by 40% through database query optimization and caching.

Software Engineer | StartupXYZ | 2018 - 2020
- Developed React-based frontends and Node.js backend services for B2B SaaS products.

EDUCATION
B.Tech Computer Science | IIT Bombay | 2018

SKILLS
TypeScript, Java, Spring Boot, AWS, Docker, Kubernetes, React, PostgreSQL

PROJECTS
E-Commerce Platform | 2023
- Built a microservices architecture with Stripe payment integration and Redis caching.
`;

const fresherResume = `
Jane Smith
jane.smith@example.com | +91-9123456780 | Pune, Maharashtra

EDUCATION
B.Tech Computer Science | MIT Pune | 2024
- CGPA: 8.9/10. Major project: Online Blood Bank Management System.

PROJECTS
Portfolio Website | 2024
- Built a personal portfolio using React, Tailwind CSS, and Framer Motion.

SKILLS
JavaScript, React, Node.js, HTML, CSS, Git, MongoDB

CERTIFICATIONS
AWS Cloud Practitioner | 2023
`;

describe('validateResume', () => {
  describe('valid resumes', () => {
    it('accepts a software engineer resume', () => {
      const result = validateResume(softwareResume);
      expect(result.isValidResume).toBe(true);
      expect(result.warningMessage).toBe('');
      expect(result.hasContactInfo).toBe(true);
      expect(result.hasExperience).toBe(true);
      expect(result.hasEducation).toBe(true);
      expect(result.hasSkills).toBe(true);
    });

    it('accepts a fresher resume (education + projects + skills, no work experience)', () => {
      const result = validateResume(fresherResume);
      expect(result.isValidResume).toBe(true);
      expect(result.warningMessage).toBe('');
      expect(result.hasContactInfo).toBe(true);
      expect(result.hasEducation).toBe(true);
      expect(result.hasSkills).toBe(true);
      expect(result.hasProjects).toBe(true);
    });

    it('accepts a resume even when it contains a Summary section alongside strong structure', () => {
      const resumeWithSummary = `
John Doe
john.doe@example.com | +91-9876543210 | Bengaluru, Karnataka

## Summary
Senior Software Engineer with 5+ years of experience.

WORK EXPERIENCE
Senior Software Engineer | TechCorp India | 2020 - Present
- Built REST APIs using Spring Boot and AWS.

EDUCATION
B.Tech Computer Science | IIT Bombay | 2018

SKILLS
TypeScript, Java, AWS
`;
      const result = validateResume(resumeWithSummary);
      expect(result.isValidResume).toBe(true);
      expect(result.warningMessage).toBe('');
    });
  });

  describe('rejected non-resume documents', () => {
    it('rejects a handoff Markdown doc with email + Skills but no resume structure', () => {
      const handoffDoc = `
# Handoff Document - Authentication Service

## Summary
This document covers the handoff of the authentication service to the on-call team.

Contact: jane.smith@example.com

Skills: JavaScript, React, Node.js

git commit a1b2c3d4 - implement login flow

npm run build to deploy.

AGENTS.md instructions: follow the on-call rotation.

\`\`\typescript
const handler = (req) => { return res; };
\`\`\`

## Milestone 2
Add OAuth2 support.
`;
      const result = validateResume(handoffDoc);
      expect(result.isValidResume).toBe(false);
      expect(result.warningMessage).toMatch(/This file doesn.?t look like a resume/);
    });

    it('rejects a doc with a ## Prompt section', () => {
      const promptDoc = `
Contact: john.doe@example.com

## Prompt
You are an AI assistant. Review the attached resume and extract skills.

Skills: communication, teamwork
`;
      const result = validateResume(promptDoc);
      expect(result.isValidResume).toBe(false);
      expect(result.warningMessage).toMatch(/This file doesn.?t look like a resume/);
    });

    it('rejects a README/API spec doc', () => {
      const readmeDoc = `
# User Service - API Reference

## Endpoints
GET /api/users - lists all users
POST /api/users - creates a user

npm install
npm run start

## Milestone 1
Initial release complete.
`;
      const result = validateResume(readmeDoc);
      expect(result.isValidResume).toBe(false);
      expect(result.warningMessage).toMatch(/This file doesn.?t look like a resume/);
    });

    it('rejects email + the word "skills" alone (no section structure)', () => {
      const weakDoc = `
Contact: john.doe@example.com
Location: Bengaluru
Skills: communication, teamwork, leadership
`;
      const result = validateResume(weakDoc);
      expect(result.isValidResume).toBe(false);
      expect(result.hasContactInfo).toBe(true);
      expect(result.hasSkills).toBe(false); // the word "skills" alone isn't resume structure
      expect(result.warningMessage).toContain('missing');
    });

    it('rejects text that is too short to be a resume', () => {
      const result = validateResume('john.doe@example.com Skills');
      expect(result.isValidResume).toBe(false);
      expect(result.warningMessage).toContain("doesn't look like a resume");
    });

    it('rejects a cooking recipe / random notes as a non-resume', () => {
      const recipe = `
Spicy Paneer Tikka Recipe

Ingredients:
- 250g paneer, cubed
- 1 cup yogurt
- 1 tbsp ginger-garlic paste
- 1 tsp turmeric powder
- 1 tsp red chili powder
- Salt to taste

Instructions:
1. Mix yogurt with all spices to make a marinade.
2. Add paneer cubes and marinate for 30 minutes.
3. Grill on a pan until golden brown.
4. Serve hot with mint chutney.

Notes: Adjust spice level to taste. Best served fresh.
`;
      const result = validateResume(recipe);
      expect(result.isValidResume).toBe(false);
      expect(result.warningMessage).toMatch(/doesn.?t (look like|appear to be) a resume/);
    });

    it('rejects empty input', () => {
      expect(validateResume('').isValidResume).toBe(false);
      expect(validateResume(undefined as unknown as string).isValidResume).toBe(false);
    });
  });
});
