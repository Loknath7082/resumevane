export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure' | 'passive-duty' | 'ai-cliche' | 'missing-metrics' | 'repeated-verbs';
  message: string;
  count: number;
  locations: number[];
  matchedPhrases?: string[];
  strongerAlternatives?: string[];
  contextLines?: string[];
}

export interface KnockoutQuestion {
  id: string;
  label: string;
  type: 'select' | 'radio';
  options: string[];
  required: boolean;
}

export type KnockoutAnswers = Record<string, string>;

export interface ExportResumeData {
  name: string;
  contact: string;
  headline?: string;
  summary: string;
  experience: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  education: Array<{ degree: string; school: string; year: string; descriptions?: string[] }>;
  skills: string[];
  additionalSections?: Array<{ heading: string; lines: string[] }>;
}

interface TextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
}

export interface PageData {
  pageNumber: number;
  text: string;
  items: TextItem[];
}

// Phase 2: Paid Mode Types

export interface MagicPass {
  pass: string;
  hash: string;
  credits: number;
  createdAt: number;
}

// Step 6: Full Job Application Kit Types
export interface CoverLetter {
  greeting: string;
  paragraphs: string[];
  signOff: string;
  fullText: string;
}

export interface InterviewPrepItem {
  question: string;
  focusArea: string;
  talkingPoints: string[];
}

export interface ApplicationEmail {
  subject: string;
  body: string;
}

export interface FullApplicationKit {
  tailoredBullets: Array<{
    original: string;
    tailored: string;
    actionVerb: string;
    metric: string;
    context: string;
    outcome: string;
  }>;
  toneProfile: 'fresher' | 'junior' | 'senior';
  humanizedVersion: string;
  credits: number;
  coverLetter?: CoverLetter;
  interviewPrep?: InterviewPrepItem[];
  applicationEmail?: ApplicationEmail;
}
