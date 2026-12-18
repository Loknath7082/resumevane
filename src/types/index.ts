export interface SiteConfig {
  name: string;
  tagline: string;
  domain: string;
  supportEmail: string;
  priceInr: number;
  creditsPerPack: number;
  freeFeatures: string[];
  paidFeatures: string[];
  compliance: {
    about: string;
    contact: string;
    pricing: string;
    privacy: string;
    terms: string;
    refund: string;
  };
}

export interface AuditResult {
  keywordMatches: KeywordMatch[];
  missingKeywords: string[];
  slopSignals: SlopSignal[];
  consistencyChecks: ConsistencyCheck[];
  smartPrompt: string;
  knockoutAnswers: KnockoutAnswer[];
}

export interface KeywordMatch {
  keyword: string;
  count: number;
  locations: number[];
  tfidfScore: number;
}

export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure';
  message: string;
  count: number;
  locations: number[];
}

export interface ConsistencyCheck {
  source: 'linkedin' | 'github' | 'portfolio';
  status: 'verified' | 'partial' | 'failed' | 'skipped';
  details: string;
}

export interface KnockoutAnswer {
  questionId: string;
  answer: 'yes' | 'no' | 'skip';
  badge: 'apply' | 'skip';
}

export interface KnockoutQuestion {
  id: string;
  label: string;
  type: 'select' | 'radio';
  options: string[];
  required: boolean;
}

export type KnockoutAnswers = Record<string, string>;

export interface ResumeData {
  text: string;
  pageData: PageData[];
  isTwoColumn: boolean;
  twoColumnWarning: boolean;
}

export interface ExportResumeData {
  name: string;
  contact: string;
  summary: string;
  experience: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  education: Array<{ degree: string; school: string; year: string }>;
  skills: string[];
}

export interface PageData {
  pageNumber: number;
  text: string;
  items: TextItem[];
}

export interface TextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
}

export interface ExportOptions {
  format: 'pdf' | 'docx';
  filename: string;
  content: string;
}

export interface ColumnDetectionResult {
  isMultiColumn: boolean;
  columnCount: number;
  warningMessage: string;
}

export interface KeywordExtractionResult {
  keywords: string[];
  topN: number;
}

export type KeywordMatchResult = Map<string, number>;

export interface TextItemWithTransform {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
}

export interface PageDataForDetection {
  pageNumber: number;
  text: string;
  items: TextItemWithTransform[];
}