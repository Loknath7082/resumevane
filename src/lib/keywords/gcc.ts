import { INDIAN_KEYWORDS } from './indian';

/**
 * GCC / Gulf Market Keywords
 * Gulf-specific terms for keyword matching in Gulf Cooperation Council countries
 * (UAE, Saudi Arabia, Qatar, Bahrain, Oman, Kuwait)
 */

export const GCC_KEYWORDS = {
  // Gulf-specific role titles
  roles: [
    'GCC', 'Global Capability Center', 'Captive', 'Offshore Development Center', 'ODC',
    'Global In-house Center', 'GIC', 'Shared Services', 'GBS', 'Global Business Services',
    'GCC Lead', 'GCC Manager', 'GCC Director', 'GCC Head',
    'Center of Excellence', 'CoE', 'Delivery Center', 'Innovation Center',
  ],

  // Gulf hiring requirements
  requirements: [
    'UAE experience', 'Saudi experience', 'Qatar experience', 'Bahrain experience', 'Oman experience', 'Kuwait experience',
    'GCC visa', 'employment visa', 'family visa', 'dependent visa', 'residence visa',
    'NOC', 'No Objection Certificate', 'labour card', 'Emirates ID', 'Iqama', 'Muqeem',
    'attested degree', 'MOFA attestation', 'embassy attestation', 'degree attestation',
    'Arabic speaker', 'bilingual Arabic English', 'Arabic language', 'native Arabic',
    'GCC national', 'local hire', 'nationalization', 'Saudization', 'Emiratization', 'Qatarization', 'Omanization', 'Bahrainization', 'Kuwaitization',
    'expat', 'expatriate', 'western expat', 'single status', 'family status',
  ],

  // Compensation terms
  compensation: [
    'AED', 'SAR', 'QAR', 'BHD', 'OMR', 'KWD', 'monthly salary', 'annual package',
    'basic salary', 'housing allowance', 'transport allowance', 'education allowance', 'annual leave',
    'air ticket', 'repatriation', 'gratuity', 'end of service benefits', 'EOSB',
    'medical insurance', 'health insurance', 'life insurance', 'family medical',
    'school fees', 'tuition', 'utility allowance', 'phone allowance',
    'tax-free', 'tax free', 'no tax', 'zero tax',
  ],

  // Tech stack preferences in GCC
  tech: [
    'Oracle', 'SAP', 'Microsoft Dynamics', 'Salesforce', 'ServiceNow',
    'banking domain', 'fintech', 'Islamic finance', 'core banking', 'Shariah compliant',
    'telecom', 'oil and gas', 'aviation', 'government sector', 'public sector',
    'smart city', 'digital transformation', 'e-government', 'blockchain', 'CBDC',
    'cloud migration', 'data center', 'hybrid cloud', 'multi-cloud',
    'Kubernetes', 'OpenShift', 'Rancher', 'Service Mesh',
  ],

  // Soft skills emphasized
  softSkills: [
    'cross-cultural', 'multinational team', 'stakeholder management',
    'regulatory compliance', 'data localization', 'cloud migration',
    'Arabic culture', 'Islamic business etiquette', 'Ramadan awareness',
    'government relations', 'PRO services', 'visa processing',
    'vendor management', 'procurement', 'contract negotiation',
    'change management', 'transformation', 'modernization',
  ],
};

export function getGCCKeywords(): string[] {
  return Object.values(GCC_KEYWORDS).flat();
}

// UI: Add to keyword pack selector
// KEYWORD_PACKS.gcc is AUGMENTATION (additive union) not replacement
// It includes ALL Indian keywords PLUS GCC-specific keywords
export const KEYWORD_PACKS = {
  indian: { 
    label: 'Indian Market (Default)', 
    keywords: INDIAN_KEYWORDS 
  },
  gcc: { 
    label: 'GCC / Gulf Market', 
    keywords: [...new Set([...INDIAN_KEYWORDS, ...getGCCKeywords()])] 
  },
  // Future: europe, us, remote, etc.
} as const;

export type KeywordPack = keyof typeof KEYWORD_PACKS;
export type KeywordPackConfig = typeof KEYWORD_PACKS[KeywordPack];