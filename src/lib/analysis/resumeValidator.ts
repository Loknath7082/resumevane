export interface ResumeValidationResult {
  hasContactInfo: boolean;
  hasExperience: boolean;
  hasEducation: boolean;
  hasSkills: boolean;
  foundSections: string[];
  missingSections: string[];
  isValidResume: boolean;
  warningMessage: string;
}

/**
 * Validates whether uploaded text contains standard resume signals
 * Returns a ResumeValidationResult with section detection and validity
 */
export function validateResume(text: string): ResumeValidationResult {
  if (!text || text.trim().length < 50) {
    return {
      hasContactInfo: false,
      hasExperience: false,
      hasEducation: false,
      hasSkills: false,
      foundSections: [],
      missingSections: ['Contact Info', 'Experience', 'Education', 'Skills'],
      isValidResume: false,
      warningMessage: 'This doesn\'t look like a standard resume — missing: Contact Info, Experience, Education, Skills.',
    };
  }

  const normalizedText = text.toLowerCase();
  const foundSections: string[] = [];
  const missingSections: string[] = [];

  // 1. Contact Info: email or phone
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}/;
  const hasContactInfo = emailRegex.test(text) || phoneRegex.test(text);
  if (hasContactInfo) foundSections.push('Contact Info');
  else missingSections.push('Contact Info');

  // 2. Experience / Work / Projects section heading or dates
  const experienceKeywords = [
    'experience', 'work experience', 'employment history', 'professional experience',
    'work history', 'projects', 'project experience', 'relevant experience',
    'career history', 'employment', 'positions held'
  ];
  const dateRegex = /\b(19|20)\d{2}\b/; // Year patterns like 2020, 2023
  const hasExperienceSection = experienceKeywords.some(keyword => 
    normalizedText.includes(keyword.toLowerCase())
  ) || (dateRegex.test(text) && normalizedText.includes('present'));
  if (hasExperienceSection) foundSections.push('Experience');
  else missingSections.push('Experience');

  // 3. Education section
  const educationKeywords = [
    'education', 'academic background', 'qualifications', 'degrees',
    'university', 'college', 'institute', 'bachelor', 'master', 'phd',
    'b.tech', 'm.tech', 'b.e.', 'm.e.', 'b.sc', 'm.sc', 'bca', 'mca',
    'diploma', 'certification'
  ];
  const hasEducation = educationKeywords.some(keyword => 
    normalizedText.includes(keyword.toLowerCase())
  );
  if (hasEducation) foundSections.push('Education');
  else missingSections.push('Education');

  // 4. Skills section
  const skillsKeywords = [
    'skills', 'technical skills', 'core competencies', 'technologies',
    'tools', 'languages', 'frameworks', 'platforms', 'databases',
    'programming languages', 'tech stack', 'proficiencies'
  ];
  const hasSkills = skillsKeywords.some(keyword => 
    normalizedText.includes(keyword.toLowerCase())
  );
  if (hasSkills) foundSections.push('Skills');
  else missingSections.push('Skills');

  const coreSectionCount = foundSections.length;
  const isValidResume = coreSectionCount >= 2;

  let warningMessage = '';
  if (!isValidResume) {
    warningMessage = `This doesn't look like a standard resume — missing: ${missingSections.join(', ')}.`;
  }

  return {
    hasContactInfo,
    hasExperience: hasExperienceSection,
    hasEducation,
    hasSkills,
    foundSections,
    missingSections,
    isValidResume,
    warningMessage,
  };
}