import type { KnockoutQuestion } from '../../types';

/**
 * Indian Market Knockout Questionnaire - 5 questions
 * Each question has Apply (required) or Skip (optional) badge
 * Answers persisted to localStorage key 'resumevane_knockout'
 */

export const knockoutQuestions: KnockoutQuestion[] = [
  {
    id: 'experience',
    label: 'Years of Experience',
    type: 'select',
    options: ['0 (Fresher)', '1-2', '3-5', '6-10', '10+'],
    required: true,
  },
  {
    id: 'location',
    label: 'Preferred Location',
    type: 'select',
    options: ['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Chennai', 'Delhi NCR', 'Remote', 'Other'],
    required: true,
  },
  {
    id: 'visa',
    label: 'Visa Status',
    type: 'radio',
    options: ['Indian Citizen', 'OCI/PIO', 'H1B/L1 (US)', 'Work Permit (Canada/UK/EU)', 'Other'],
    required: true,
  },
  {
    id: 'noticePeriod',
    label: 'Notice Period',
    type: 'select',
    options: ['Immediate (Can join right away)', '15 days', '30 days', '60 days', '90 days', 'Serving notice (Currently in notice period)'],
    required: true,
  },
  {
    id: 'salary',
    label: 'Expected Salary (LPA)',
    type: 'select',
    options: ['<10', '10-15', '15-25', '25-40', '40-60', '60+'],
    required: false,
  },
];

/**
 * Validates an answer for a given question
 * @param questionId - The ID of the question
 * @param value - The answer value to validate
 * @returns true if valid, false otherwise
 */
export function validateAnswer(questionId: string, value: string): boolean {
  const question = knockoutQuestions.find((q) => q.id === questionId);
  if (!question) return false;

  // Required questions must have a non-empty value
  if (question.required && (!value || value.trim() === '')) {
    return false;
  }

  // Optional questions can be empty
  if (!question.required && (!value || value.trim() === '')) {
    return true;
  }

  // Check if value is one of the allowed options
  return question.options.includes(value);
}