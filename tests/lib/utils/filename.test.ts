import { describe, it, expect } from 'vitest';
import { generateFilename } from '@/lib/utils/filename';

describe('generateFilename (F-14: filename sanitization)', () => {
  it('sanitizes spaces to single underscores', () => {
    expect(generateFilename('Software Engineer', 'pdf')).toBe('Software_Engineer_Resume.pdf');
  });

  it('removes path traversal characters (../)', () => {
    expect(generateFilename('../../etc/passwd', 'pdf')).not.toContain('..');
    expect(generateFilename('../../etc/passwd', 'pdf')).not.toContain('/');
  });

  it('removes special characters (< > : " | ? *)', () => {
    const name = generateFilename('My<>:resume|file"?name*', 'docx');
    expect(name).not.toMatch(/[<>:"|?\\*]/);
  });

  it('collapses multiple consecutive underscores into one', () => {
    expect(generateFilename('A___B   C', 'pdf')).toBe('A_B_C_Resume.pdf');
  });

  it('strips leading and trailing underscores', () => {
    expect(generateFilename('___Engineer___', 'pdf')).toBe('Engineer_Resume.pdf');
  });

  it('defaults to "Resume" when role is empty or only sanitizable characters', () => {
    expect(generateFilename('', 'pdf')).toBe('Resume.pdf');
    expect(generateFilename('   ', 'pdf')).toBe('Resume.pdf');
    expect(generateFilename('!!!', 'pdf')).toBe('Resume.pdf');
  });

  it('keeps valid alphanumeric, hyphen, and underscore characters', () => {
    expect(generateFilename('Sr_Dev-2', 'pdf')).toBe('Sr_Dev-2_Resume.pdf');
  });

  it('returns .docx extension when requested', () => {
    expect(generateFilename('Engineer', 'docx')).toMatch(/\.docx$/);
  });
});
