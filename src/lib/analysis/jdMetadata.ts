/**
 * Zero-AI JD Metadata Extraction
 * 
 * Extracts role, company, and jobId from Job Description text using
 * pure TypeScript pattern matching. Inspired by Resume-Matcher's
 * plain-code JD metadata detection.
 * 
 * Handles common Indian JD formats (LinkedIn, Naukri, Internshala,
 * Wellfound, company career pages) cleanly.
 * Returns null for fields it cannot detect reliably.
 */

export interface JDMetadata {
  role: string | null;
  company: string | null;
  jobId: string | null;
}

const ROLE_KEYWORDS = [
  'senior software engineer', 'lead software engineer', 'principal software engineer',
  'staff software engineer', 'software engineer', 'frontend developer', 'backend developer',
  'full stack developer', 'fullstack developer', 'web developer', 'mobile developer',
  'ios developer', 'android developer', 'react developer', 'vue developer', 'angular developer',
  'node.js developer', 'nodejs developer', 'python developer', 'java developer', 'go developer',
  'golang developer', 'devops engineer', 'site reliability engineer', 'sre', 'cloud engineer',
  'data engineer', 'data scientist', 'ml engineer', 'machine learning engineer', 'ai engineer',
  'qa engineer', 'test engineer', 'automation engineer', 'security engineer', 'systems engineer',
  'network engineer', 'embedded engineer', 'firmware engineer', 'technical lead', 'team lead',
  'engineering manager', 'vp engineering', 'cto', 'architect', 'solution architect',
  'technical architect', 'data analyst', 'business analyst', 'product analyst', 'product manager',
  'technical product manager', 'program manager', 'project manager', 'scrum master', 'agile coach',
  'hr executive', 'hr manager', 'human resources', 'recruiter', 'talent acquisition',
  'digital marketing', 'seo specialist', 'sem specialist', 'content writer', 'content strategist',
  'social media manager', 'marketing manager', 'brand manager', 'growth manager', 'sales executive',
  'sales manager', 'account manager', 'business development', 'customer success', 'customer support',
  'operations manager', 'operations executive', 'finance analyst', 'financial analyst', 'accountant',
  'chartered accountant', 'ca', 'investment analyst', 'equity research', 'risk analyst',
  'credit analyst', 'consultant', 'management consultant', 'strategy consultant', 'project coordinator',
  'executive assistant', 'administrative assistant', 'office manager', 'data entry', 'analyst',
  'associate', 'intern', 'trainee', 'graduate trainee', 'management trainee',
];

const COMPANY_INDICATORS = [
  'tech mahindra', 'oracle india', 'microsoft india', 'google india', 'amazon india',
  'meta india', 'adobe india', 'salesforce india', 'vmware india', 'intel india',
  'nvidia india', 'qualcomm india', 'dell india', 'hp india', 'ibm india',
  'accenture india', 'capgemini india', 'cognizant', 'deloitte', 'ey india', 'kpmg',
  'pwc india', 'bain', 'bcg', 'mckinsey', 'mckinsey india', 'infosys', 'wipro', 'hcl',
  'lti', 'mindtree', 'mphasis', 'persistent', 'coforge', 'cyient', 'zensar', 'sonata', 'tcs',
  'hindustan unilever', 'state bank of india', 'bank of baroda', 'canara bank', 'union bank',
  'indian bank', 'yes bank', 'idfc first', 'kotak mahindra bank', 'axis bank', 'hdfc bank',
  'icici bank', 'reliance', 'tata', 'adani', 'birla', 'mahindra', 'godrej', 'hul', 'itc',
  'bajaj', 'hero', 'maruti', 'hyundai', 'kia', 'ford', 'honda', 'toyota', 'icici', 'hdfc',
  'kotak', 'sbi', 'pnb', 'razorpay', 'paytm', 'phonepe', 'google pay', 'zomato', 'swiggy',
  'ola', 'uber', 'rapido', 'blinkit', 'zepto', 'flipkart', 'amazon', 'myntra', 'ajio',
  'meesho', 'nykaa', 'byju', 'unacademy', 'vedantu', 'upgrad', 'scaler', 'newton school',
  'cred', 'groww', 'zerodha', 'upstox', 'angle one', '5paisa', 'policybazaar', 'acko',
  'digit', 'turtlemint', 'freshworks', 'zoho', 'chargebee', 'postman', 'browserstack',
  'druva', 'freshdesk', 'freshservice', 'kaleyra', 'gupshup', 'hasura', 'supabase',
  'vercel', 'netlify', 'railway', 'render', 'oliver wyman', 'kearney', 'strategy&', 'rbc',
  'jpmorgan', 'morgan stanley', 'goldman sachs', 'citibank', 'bank of america', 'barclays',
  'deutsche bank', 'hsbc', 'standard chartered', 'ubs', 'credit suisse', 'wells fargo',
  'accenture', 'deloitte', 'ey', 'kpmg', 'pwc', 'bain', 'bcg', 'mckinsey',
];

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[•\-\*·]/g, ' ').replace(/\s+/g, ' ').trim();
}

function cleanRolePrefix(role: string): string {
  // Remove common prefixes that get captured by regex
  return role
    .replace(/^(a|an|the|for)\s+/i, '')
    .replace(/^as\s+/i, '')
    .trim();
}

function extractRole(text: string): string | null {
  const normalized = normalizeText(text);
  
  // Pattern 1: Explicit role patterns
  const hiringPatterns = [
    /we are (?:looking for|hiring|seeking|recruiting)\s+(?:a|an|the)?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
    /hiring\s+(?:a|an|the)?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
    /position\s*:?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
    /role\s*:?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
    /job title\s*:?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
    /designation\s*:?\s*([a-z][a-z\s]+(?:engineer|developer|analyst|manager|lead|architect|scientist|specialist|consultant|intern|trainee|associate|executive|director|vp|cto|ceo|coo|cfo|president|head|principal|staff|senior|junior|entry.level|fresher))/gi,
  ];

  for (const pattern of hiringPatterns) {
    const matches = normalized.matchAll(pattern);
    for (const match of matches) {
      const role = match[1] ? cleanRolePrefix(match[1].trim()) : undefined;
      if (!role) continue;
      if (role.length > 3 && role.length < 80) return capitalizeRole(role);
    }
  }

  // Pattern 2: Keyword search in first 500 chars
  const firstPart = normalized.substring(0, 500);
  for (const keyword of ROLE_KEYWORDS) {
    if (firstPart.includes(keyword)) return capitalizeRole(keyword);
  }

  // Pattern 3: "About the role" section
  const aboutRoleIdx = normalized.indexOf('about the role');
  if (aboutRoleIdx !== -1) {
    const section = normalized.substring(aboutRoleIdx, aboutRoleIdx + 300);
    for (const keyword of ROLE_KEYWORDS) {
      if (section.includes(keyword)) return capitalizeRole(keyword);
    }
  }

  return null;
}

function capitalizeRole(role: string): string {
  const abbreviations: Record<string, string> = {
    'sre': 'SRE', 'cto': 'CTO', 'ceo': 'CEO', 'coo': 'COO', 'cfo': 'CFO', 'vp': 'VP',
    'hr': 'HR', 'qa': 'QA', 'ai': 'AI', 'ml': 'ML', 'ui': 'UI', 'ux': 'UX', 'api': 'API',
    'sql': 'SQL', 'nosql': 'NoSQL', 'devops': 'DevOps', 'ios': 'iOS', 'android': 'Android',
    'react': 'React', 'vue': 'Vue', 'angular': 'Angular', 'node.js': 'Node.js', 'nodejs': 'Node.js',
    'golang': 'Go', 'javascript': 'JavaScript', 'typescript': 'TypeScript', 'python': 'Python',
    'aws': 'AWS', 'gcp': 'GCP', 'azure': 'Azure', 'kubernetes': 'Kubernetes', 'docker': 'Docker',
    'ci/cd': 'CI/CD', 'terraform': 'Terraform',
  };

  const lowerRole = role.toLowerCase();
  if (abbreviations[lowerRole]) return abbreviations[lowerRole];

  // Only expand abbreviations if they appear as whole words
  for (const [abbr, full] of Object.entries(abbreviations)) {
    const regex = new RegExp(`\\b${abbr}\\b`, 'gi');
    if (regex.test(role)) return role.replace(regex, full);
  }

  return role.split(/\s+/).map(w => {
    if (w.toLowerCase() === 'of' || w.toLowerCase() === 'and' || w.toLowerCase() === 'the') return w.toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

function extractCompany(text: string): string | null {
  const normalized = normalizeText(text);
  
  // Pattern 1: "at Company" or "join Company" - but not "join Company as Role"
  const companyPatterns = [
    /\bat\s+([a-z][a-z\s&.'-]{2,60}?)(?:\s+(?:we|is|are|,|\.|;|:|looking|hiring|seeking|recruiting|for|to|\n))/gi,
    /\bjoin\s+([a-z][a-z\s&.'-]{2,60}?)(?:\s+(?:us|our|we|,|\.|;|:|\n))/gi,
    /\bcompany\s*:?\s*([a-z][a-z\s&.'-]{2,60}?)(?:\s+(?:is|we|,|\.|;|:|\n))/gi,
    /\borganization\s*:?\s*([a-z][a-z\s&.'-]{2,60}?)(?:\s+(?:is|we|,|\.|;|:|\n))/gi,
    /^([a-z][a-z\s&.'-]{2,60}?)\s+(?:is|are|looking|hiring|seeking|recruiting)/gim,
  ];

  for (const pattern of companyPatterns) {
    const matches = normalized.matchAll(pattern);
    for (const match of matches) {
      const company = match[1]?.trim();
      if (company && company.length > 2 && company.length < 80 && isLikelyCompany(company)) {
        return capitalizeCompany(company);
      }
    }
  }

  // Pattern 2: Known companies in first 1000 chars
  const firstPart = normalized.substring(0, 1000);
  for (const indicator of COMPANY_INDICATORS) {
    if (firstPart.includes(indicator)) return capitalizeCompany(indicator);
  }

  // Pattern 3: "About the company" section
  const aboutCompanyIdx = normalized.indexOf('about the company');
  if (aboutCompanyIdx === -1) {
    const aboutUsIdx = normalized.indexOf('about us');
    if (aboutUsIdx !== -1) {
      const section = normalized.substring(aboutUsIdx, aboutUsIdx + 500);
      for (const indicator of COMPANY_INDICATORS) {
        if (section.includes(indicator)) return capitalizeCompany(indicator);
      }
    }
  } else {
    const section = normalized.substring(aboutCompanyIdx, aboutCompanyIdx + 500);
    for (const indicator of COMPANY_INDICATORS) {
      if (section.includes(indicator)) return capitalizeCompany(indicator);
    }
  }

  return null;
}

function isLikelyCompany(text: string): boolean {
  const lower = text.toLowerCase();
  const genericWords = [
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'we', 'our', 'us', 'you', 'your', 'their', 'this', 'that', 'these',
    'role', 'position', 'job', 'work', 'team', 'company', 'organization',
    'looking', 'hiring', 'seeking', 'recruiting', 'candidate', 'applicant',
    'experience', 'skills', 'requirements', 'qualifications', 'responsibilities',
    'location', 'remote', 'hybrid', 'onsite', 'full.time', 'part.time',
    'contract', 'permanent', 'temporary', 'internship', 'fresher', 'entry',
    'an', 'a', 'for', 'with', 'from', 'by', 'about', 'as',
  ];
  if (genericWords.includes(lower)) return false;
  if (lower.startsWith('we ') || lower.startsWith('our ') || lower.startsWith('you ') || 
      lower.startsWith('an ') || lower.startsWith('for ') || lower.startsWith('as ')) return false;
  if (/^\d+$/.test(lower)) return false;
  if (!/[a-z]/.test(lower)) return false;
  return true;
}

function capitalizeCompany(company: string): string {
  const knownCompanies: Record<string, string> = {
    'tcs': 'TCS', 'infosys': 'Infosys', 'wipro': 'Wipro', 'hcl': 'HCL',
    'tech mahindra': 'Tech Mahindra', 'lti': 'LTI', 'mindtree': 'Mindtree',
    'mphasis': 'Mphasis', 'persistent': 'Persistent Systems', 'coforge': 'Coforge',
    'cyient': 'Cyient', 'zensar': 'Zensar Technologies', 'sonata': 'Sonata Software',
    'oracle india': 'Oracle India', 'microsoft india': 'Microsoft India',
    'google india': 'Google India', 'amazon india': 'Amazon India', 'meta india': 'Meta India',
    'adobe india': 'Adobe India', 'salesforce india': 'Salesforce India',
    'vmware india': 'VMware India', 'intel india': 'Intel India', 'nvidia india': 'NVIDIA India',
    'qualcomm india': 'Qualcomm India', 'dell india': 'Dell India', 'hp india': 'HP India',
    'ibm india': 'IBM India', 'accenture india': 'Accenture India', 'capgemini india': 'Capgemini India',
    'cognizant': 'Cognizant', 'deloitte': 'Deloitte', 'ey india': 'EY India', 'kpmg': 'KPMG',
    'pwc india': 'PwC India', 'bain': 'Bain & Company', 'bcg': 'Boston Consulting Group',
    'mckinsey': 'McKinsey & Company', 'mckinsey india': 'McKinsey India',
    'reliance': 'Reliance Industries', 'tata': 'Tata Group', 'adani': 'Adani Group',
    'birla': 'Birla Group', 'mahindra': 'Mahindra Group', 'godrej': 'Godrej Group',
    'hindustan unilever': 'Hindustan Unilever', 'hul': 'HUL', 'itc': 'ITC Limited',
    'bajaj': 'Bajaj Group', 'hero': 'Hero MotoCorp', 'maruti': 'Maruti Suzuki',
    'hyundai': 'Hyundai', 'kia': 'Kia', 'ford': 'Ford', 'honda': 'Honda', 'toyota': 'Toyota',
    'icici': 'ICICI Bank', 'hdfc': 'HDFC', 'hdfc bank': 'HDFC Bank', 'axis bank': 'Axis Bank',
    'kotak': 'Kotak Mahindra Bank', 'sbi': 'State Bank of India', 'state bank of india': 'State Bank of India',
    'pnb': 'Punjab National Bank', 'bank of baroda': 'Bank of Baroda', 'canara bank': 'Canara Bank',
    'union bank': 'Union Bank of India', 'indian bank': 'Indian Bank', 'yes bank': 'Yes Bank',
    'idfc': 'IDFC', 'idfc first': 'IDFC First Bank', 'razorpay': 'Razorpay', 'paytm': 'Paytm',
    'phonepe': 'PhonePe', 'google pay': 'Google Pay', 'zomato': 'Zomato', 'swiggy': 'Swiggy',
    'ola': 'Ola', 'uber': 'Uber', 'rapido': 'Rapido', 'blinkit': 'Blinkit', 'zepto': 'Zepto',
    'flipkart': 'Flipkart', 'myntra': 'Myntra', 'ajio': 'AJIO', 'meesho': 'Meesho', 'nykaa': 'Nykaa',
    'byju': 'BYJU\'S', 'unacademy': 'Unacademy', 'vedantu': 'Vedantu', 'upgrad': 'upGrad',
    'scaler': 'Scaler', 'newton school': 'Newton School', 'cred': 'CRED', 'groww': 'Groww',
    'zerodha': 'Zerodha', 'upstox': 'Upstox', 'angle one': 'Angel One', '5paisa': '5paisa',
    'policybazaar': 'Policybazaar', 'acko': 'ACKO', 'digit': 'Digit Insurance', 'turtlemint': 'Turtlemint',
    'freshworks': 'Freshworks', 'zoho': 'Zoho', 'chargebee': 'Chargebee', 'postman': 'Postman',
    'browserstack': 'BrowserStack', 'druva': 'Druva', 'kaleyra': 'Kaleyra', 'gupshup': 'Gupshup',
    'hasura': 'Hasura', 'supabase': 'Supabase', 'vercel': 'Vercel', 'netlify': 'Netlify',
    'railway': 'Railway', 'render': 'Render',
    'oliver wyman': 'Oliver Wyman', 'kearney': 'Kearney',
    'strategy&': 'Strategy&', 'rbc': 'RBC', 'jpmorgan': 'JPMorgan Chase', 'morgan stanley': 'Morgan Stanley',
    'goldman sachs': 'Goldman Sachs', 'citibank': 'Citibank', 'bank of america': 'Bank of America',
    'barclays': 'Barclays', 'deutsche bank': 'Deutsche Bank', 'hsbc': 'HSBC',
    'standard chartered': 'Standard Chartered', 'ubs': 'UBS', 'credit suisse': 'Credit Suisse',
    'wells fargo': 'Wells Fargo',
  };

  const lower = company.toLowerCase();
  if (knownCompanies[lower]) return knownCompanies[lower];

  return company.split(/\s+/).map(w => {
    if (w.toLowerCase() === 'of' || w.toLowerCase() === 'and' || w.toLowerCase() === 'the' || w.toLowerCase() === '&') return w.toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

function extractJobId(text: string): string | null {
  const patterns = [
    /job\s*(?:id|number|code|ref|reference)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /requisition\s*(?:id|number|code)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /req\s*(?:id|number|code)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /position\s*(?:id|number)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /opening\s*(?:id|number)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /vacancy\s*(?:id|number)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /reference\s*(?:id|number|code)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /application\s*(?:id|number)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /tracking\s*(?:id|number)\s*[:#\-]\s*([A-Z0-9\-_]{4,30})/gi,
    /job\s*id\s*[:#]\s*([A-Z0-9]{6,20})/gi,
    /job\s*id\s*[:#]\s*(\d{8,12})/gi,
  ];

  for (const pattern of patterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      const id = (match[1] ?? '').trim().toUpperCase();
      if (id.length >= 4 && id.length <= 30 && /[A-Z0-9]/.test(id)) return id;
    }
  }
  return null;
}

export function extractJDMetadata(jdText: string): JDMetadata {
  if (!jdText || typeof jdText !== 'string' || jdText.trim().length < 20) {
    return { role: null, company: null, jobId: null };
  }
  return {
    role: extractRole(jdText.trim()),
    company: extractCompany(jdText.trim()),
    jobId: extractJobId(jdText.trim()),
  };
}

export function getJDMetadataDisplay(metadata: JDMetadata): string {
  const parts: string[] = [];
  if (metadata.role) parts.push(metadata.role);
  if (metadata.company) parts.push(`at ${metadata.company}`);
  return parts.length > 0 ? `Targeting: ${parts.join(' ')}` : '';
}