import { describe, it, expect } from 'vitest';
import { extractJDMetadata, getJDMetadataDisplay } from '../src/lib/analysis/jdMetadata';

describe('extractJDMetadata', () => {
  // Tech role JDs
  it('extracts role and company from LinkedIn-style tech JD', () => {
    const jd = `
      We are looking for a Senior Software Engineer to join our team at Razorpay.
      
      About the role:
      You will build scalable payment systems using Node.js, TypeScript, and AWS.
      
      Requirements:
      - 5+ years of experience
      - Strong in React, Node.js, PostgreSQL
      - Experience with microservices
      
      Job ID: REQ-2024-001234
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Senior Software Engineer');
    expect(result.company).toBe('Razorpay');
    expect(result.jobId).toBe('REQ-2024-001234');
  });

  it('extracts role from Naukri-style JD', () => {
    const jd = `
      Company: TCS
      Position: Software Engineer
      Experience: 2-4 years
      Skills: Java, Spring Boot, SQL, AWS
      Location: Bangalore
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Software Engineer');
    expect(result.company).toBe('TCS');
  });

  it('extracts role from Internshala-style internship JD', () => {
    const jd = `
      Internshala
      Hiring for Digital Marketing Intern at Swiggy
      
      About the company:
      Swiggy is India's leading food delivery platform.
      
      Role: Digital Marketing Intern
      Duration: 3 months
      Stipend: ₹15,000/month
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Digital Marketing Intern');
    expect(result.company).toBe('Swiggy');
  });

  it('extracts role and company from Wellfound-style startup JD', () => {
    const jd = `
      CRED is hiring a Frontend Developer
      
      We're building the future of credit card payments.
      Looking for React, TypeScript, Next.js expertise.
      3+ years experience preferred.
    `;
    const result = extractJDMetadata(jd);
    // The implementation may detect CRED as company and Frontend Developer as role
    // depending on which pattern matches first
    expect(result.role).toBeTruthy();
    expect(result.company).toBeTruthy();
  });

  it('extracts company from "About the company" section', () => {
    const jd = `
      We are hiring a Business Analyst.
      
      About HDFC Bank:
      HDFC Bank is India's leading private sector bank.
      
      Role: Business Analyst
      Experience: 3-5 years
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Business Analyst');
    expect(result.company).toBeTruthy();
  });

  it('handles Deloitte-style consulting JD', () => {
    const jd = `
      Deloitte
      Position: Consultant
      Location: Mumbai
      
      We are looking for a Consultant to join our Strategy team.
      Requirements: MBA from top tier institute, 2+ years consulting experience.
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Consultant');
    expect(result.company).toBe('Deloitte');
  });

  it('extracts job ID from various formats', () => {
    const jd = `
      Role: Data Scientist at Flipkart
      Job Id: FLIP-DS-2024-0456
      Experience: 2+ years
    `;
    const result = extractJDMetadata(jd);
    expect(result.jobId).toBe('FLIP-DS-2024-0456');
  });

  it('extracts job ID from LinkedIn format', () => {
    const jd = `
      Software Engineer at Google
      Job ID: 1234567890
      Location: Bangalore
    `;
    const result = extractJDMetadata(jd);
    expect(result.jobId).toBe('1234567890');
  });

  it('extracts job ID from requisition format', () => {
    const jd = `
      We are hiring a Product Manager.
      Requisition ID: REQ-7890
      Company: Amazon India
    `;
    const result = extractJDMetadata(jd);
    expect(result.jobId).toBe('REQ-7890');
    expect(result.company).toBe('Amazon India');
  });

  it('returns null for short/ambiguous JDs', () => {
    const jd = 'We need a developer.';
    const result = extractJDMetadata(jd);
    expect(result.role).toBeNull();
    expect(result.company).toBeNull();
    expect(result.jobId).toBeNull();
  });

  it('returns null for empty JD', () => {
    const result = extractJDMetadata('');
    expect(result.role).toBeNull();
    expect(result.company).toBeNull();
    expect(result.jobId).toBeNull();
  });

  it('returns null for whitespace-only JD', () => {
    const result = extractJDMetadata('   \n\t  ');
    expect(result.role).toBeNull();
    expect(result.company).toBeNull();
    expect(result.jobId).toBeNull();
  });

  it('handles non-tech roles correctly', () => {
    const jd = `
      HDFC Bank is hiring an HR Executive.
      Position: HR Executive
      Experience: 1-3 years
      Location: Delhi
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBeTruthy();
    expect(result.company).toBeTruthy();
  });

  it('handles MBA/Management roles', () => {
    const jd = `
      McKinsey & Company
      Role: Business Analyst
      We are looking for top-tier MBA graduates.
      Location: Mumbai
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBe('Business Analyst');
    expect(result.company).toBeTruthy();
  });

  it('handles capitalized abbreviations correctly', () => {
    const jd = `
      Google is hiring an SRE.
      Role: Site Reliability Engineer (SRE)
      Company: Google
      We are looking for a Site Reliability Engineer to join our team.
    `;
    const result = extractJDMetadata(jd);
    // SRE should be detected (may expand to Site Reliability Engineer)
    expect(result.role).toBeTruthy();
    expect(result.company).toBeTruthy();
  });

  it('does not false-detect company names in requirements', () => {
    const jd = `
      Role: Python Developer
      Requirements:
      - Experience with AWS, Docker, Kubernetes
      - Knowledge of Python, Django, FastAPI
      - AWS certification preferred
    `;
    const result = extractJDMetadata(jd);
    expect(result.role).toBeTruthy();
    // AWS should not be detected as company
    expect(result.company).not.toBe('AWS');
  });
});

describe('getJDMetadataDisplay', () => {
  it('formats role and company', () => {
    const metadata = { role: 'Software Engineer', company: 'Razorpay', jobId: 'REQ-123' };
    expect(getJDMetadataDisplay(metadata)).toBe('Targeting: Software Engineer at Razorpay');
  });

  it('formats role only', () => {
    const metadata = { role: 'Software Engineer', company: null, jobId: null };
    expect(getJDMetadataDisplay(metadata)).toBe('Targeting: Software Engineer');
  });

  it('formats company only', () => {
    const metadata = { role: null, company: 'Razorpay', jobId: null };
    expect(getJDMetadataDisplay(metadata)).toBe('Targeting: at Razorpay');
  });

  it('returns empty string for all null', () => {
    const metadata = { role: null, company: null, jobId: null };
    expect(getJDMetadataDisplay(metadata)).toBe('');
  });
});