export const siteConfig = {
  name: 'ResumeVane',
  tagline: 'Check if your resume passes ATS filters',
  domain: 'resumevane.dev',
  // OG/Twitter images are served from the Cloudflare Workers preview domain.
  ogImageDomain: 'resumevane.loklabs.workers.dev',
  supportEmail: 'support@resumevane.dev',
  priceInr: 49,
  creditsPerPack: 7,
  freeFeatures: [
    'Upload PDF or DOCX (up to 5MB) — text extracted in your browser',
    'ATS X-Ray: see exactly what recruiters see',
    'Keyword match against job descriptions',
    'Indian market fit questionnaire (5 questions)',
    'Buzzword & cliché detection',
    'Profile consistency check (LinkedIn, GitHub, Portfolio)',
    'Generate a structured AI prompt for tailoring',
    'Download as PDF or DOCX (ATS-safe single column)',
  ],
  paidFeatures: [
    'AI Tailor: rewrite bullets for a specific job',
    'Evidence Interviewer: 2–3 questions to capture your real impact',
    'Humanizer: strip buzzwords and clichés from your writing',
    'Side-by-side diff: accept or reject each change',
    'Application pack: tailored resume, LinkedIn sync, outreach draft, interview prep',
    'Magic Pass: 7 credits for ₹49, no signup, no expiry, stored locally',
  ],
  compliance: {
    about: 'About ResumeVane',
    contact: 'Contact & Support',
    pricing: 'Pricing & Credits',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    refund: 'Refund Policy',
  },
} as const;

export type SiteConfig = typeof siteConfig;