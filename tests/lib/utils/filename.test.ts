import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateFilename } from '@/lib/utils/filename';

describe('generateFilename (F-14: filename sanitization)', () => {
  // Pin the clock so date-based assertions pass on ANY calendar date.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sanitizes spaces to single underscores', () => {
    expect(generateFilename('Software Engineer', 'pdf')).toBe('ResumeVane_Software_Engineer_2026-12-20.pdf');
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
    expect(generateFilename('A___B   C', 'pdf')).toBe('ResumeVane_A_B_C_2026-12-20.pdf');
  });

  it('strips leading and trailing underscores', () => {
    expect(generateFilename('___Engineer___', 'pdf')).toBe('ResumeVane_Engineer_2026-12-20.pdf');
  });

  it('defaults to "Resume" when role is empty or only sanitizable characters', () => {
    expect(generateFilename('', 'pdf')).toBe('ResumeVane_Resume_2026-12-20.pdf');
    expect(generateFilename('   ', 'pdf')).toBe('ResumeVane_Resume_2026-12-20.pdf');
    expect(generateFilename('!!!', 'pdf')).toBe('ResumeVane_Resume_2026-12-20.pdf');
  });

  it('keeps valid alphanumeric, hyphen, and underscore characters', () => {
    expect(generateFilename('Sr_Dev-2', 'pdf')).toBe('ResumeVane_Sr_Dev-2_2026-12-20.pdf');
  });

  it('returns .docx extension when requested', () => {
    expect(generateFilename('Engineer', 'docx')).toMatch(/\.docx$/);
  });
});
