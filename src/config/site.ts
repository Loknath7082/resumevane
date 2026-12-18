export const siteConfig = {
  name: 'ResumeVane',
  tagline: 'ATS-optimized resumes for Indian tech jobs',
  domain: 'resumevane.dev',
  supportEmail: 'support@resumevane.dev',
  priceInr: 49,
  creditsPerPack: 7,
  freeFeatures: [
    'PDF text extraction (5MB limit)',
    'ATS X-Ray view with 2-column detection',
    'Keyword matching with TF-IDF + Aho-Corasick',
    'Indian knockout questionnaire (5 questions)',
    '7-signal AI-slop detection',
    '4-way consistency check (LinkedIn, GitHub, Portfolio)',
    'Smart Prompt generator (3 experience variants)',
    'PDF + DOCX export (ATS-safe 1-column)',
  ],
  paidFeatures: [
    'AI Tailor: rewrite bullets for specific JD',
    'Truth-Locked Evidence Interviewer (2-3 questions)',
    'Zero-Jargon Humanizer',
    'Side-by-Side Diff with Accept/Reject',
    'Chained Application Pack (4 artifacts)',
    'Magic Pass: 7 credits, no signup, no expiry',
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