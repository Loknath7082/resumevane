import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import fileSaver from 'file-saver';
import { TemplateBuilder } from '@/components/islands/TemplateBuilder';
import { ExportBox } from '@/components/islands/ExportBox';
import { PDFExtractor } from '@/components/islands/PDFExtractor';
import { Workspace } from '@/components/Workspace';
import { getDraft, saveDraft } from '@/lib/storage/draftStorage';

vi.mock('file-saver', () => ({ default: { saveAs: vi.fn() } }));
vi.mock('@/lib/storage/idb', () => ({}));

const resume = `JANE DOE
Software Engineer
jane@example.org | +91 9876543210 | Berlin, Germany
SUMMARY
${'Built reliable developer tools and automated releases. '.repeat(15)}
EXPERIENCE
Software Engineer | Acme | Jan 2020 - Dec 2024
- Built release tools used by 50 teams
PROJECTS
Release Tracker
- Created a TypeScript dashboard
EDUCATION
Bachelor of Science | State University | 2019
SKILLS
TypeScript, React, Docker`;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(fileSaver.saveAs).mockClear();
});

async function lastDownload() {
  await waitFor(() => expect(fileSaver.saveAs).toHaveBeenCalled());
  const blob = vi.mocked(fileSaver.saveAs).mock.calls.at(-1)![0] as Blob;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

it.each(['Markdown', 'JSON'])('Templates %s keeps full identity, summary and every core section', async format => {
  render(<TemplateBuilder />);
  fireEvent.click(screen.getByRole('button', { name: 'Paste resume text instead' }));
  fireEvent.change(screen.getByLabelText('Paste resume text'), { target: { value: resume } });
  fireEvent.click(screen.getByRole('button', { name: 'Use Resume Text' }));
  fireEvent.click(screen.getByRole('button', { name: `Download ${format}` }));
  const text = await lastDownload();
  for (const value of ['JANE DOE', 'jane@example.org', 'Acme', 'Release Tracker', 'State University', 'TypeScript']) {
    expect(text).toContain(value);
  }
  expect(text).toContain('Built reliable developer tools and automated releases. '.repeat(15).trim());
  expect(text).not.toContain('...');
  if (format === 'JSON') {
    const data = JSON.parse(text);
    expect(data.experience).toHaveLength(1);
    expect(data.education).toHaveLength(1);
    expect(data.projects).toHaveLength(1);
    expect(data.skills).not.toHaveLength(0);
  }
});

it.each(['Markdown', 'JSON'])('custom text overrides uploaded data consistently for %s', async format => {
  render(<ExportBox resumeData={{ name: 'OLD NAME', contact: 'old@example.org', summary: 'old', experience: [], education: [], skills: [] }} role="Engineer" rawResumeText="OLD NAME" />);
  fireEvent.click(screen.getByText('Using your resume · Edit text'));
  fireEvent.change(screen.getByLabelText('Paste AI-tailored resume text here (optional)'), { target: { value: resume } });
  fireEvent.click(screen.getByRole('button', { name: `Download ${format}` }));
  const text = await lastDownload();
  expect(text).toContain('JANE DOE');
  expect(text).toContain('State University');
  expect(text).not.toContain('OLD NAME');
});

it('synchronizes the loaded file confirmation when saved input arrives after hydration', () => {
  const onTextExtracted = vi.fn();
  const { rerender } = render(<PDFExtractor onTextExtracted={onTextExtracted} />);
  rerender(<PDFExtractor onTextExtracted={onTextExtracted} initialText={resume} initialFileName="saved.pdf" />);
  expect(screen.getByText('Resume loaded')).toBeInTheDocument();
  expect(screen.getByText(/saved.pdf/)).toBeInTheDocument();
});

it('academic preview has one Education section and a distinct Research section', () => {
  render(<ExportBox role="Engineer" />);
  const card = screen.getByRole('button', { name: /^Select Academic & Research/ }).parentElement!;
  expect(card.querySelector('.template-paper')?.textContent?.match(/EDUCATION/g)).toHaveLength(1);
  expect(card.querySelector('.template-paper')).toHaveTextContent('RESEARCH');
});

it('continues autosaving edits after restoring a draft on Templates', async () => {
  saveDraft({ resumeText: resume, resumeFileName: 'saved.pdf', jdText: '' });
  render(<TemplateBuilder />);
  fireEvent.click(screen.getByRole('button', { name: 'Change file' }));
  fireEvent.click(screen.getByRole('button', { name: 'Paste resume text instead' }));
  fireEvent.change(screen.getByLabelText('Paste resume text'), { target: { value: resume.replace('JANE DOE', 'JANE SMITH') } });
  fireEvent.click(screen.getByRole('button', { name: 'Use Resume Text' }));
  await waitFor(() => expect(getDraft()?.resumeText).toContain('JANE SMITH'));
});

it('empty and garbage input never show a score', () => {
  render(<Workspace />);
  fireEvent.click(screen.getByRole('button', { name: 'Check My Resume Free' }));
  expect(screen.queryByLabelText('ATS Score Breakdown')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Paste resume text instead' }));
  fireEvent.change(screen.getByLabelText('Paste resume text'), { target: { value: 'hello world test 123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Use Resume Text' }));
  fireEvent.click(screen.getByRole('button', { name: 'Check My Resume Free' }));
  expect(screen.queryByLabelText('ATS Score Breakdown')).toBeNull();
});

it('clear saved data clears both the persisted draft and the in-memory resume/JD', async () => {
  saveDraft({ resumeText: resume, resumeFileName: 'saved.pdf', jdText: 'Developer' });
  render(<Workspace />);
  expect(await screen.findByText('Your previous draft was restored from this device')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Clear all saved draft data from this device' }));
  expect(getDraft()).toBeNull();
  expect(sessionStorage.length).toBe(0);
  expect(screen.queryByLabelText('ATS Score Breakdown')).toBeNull();
  expect(screen.getByRole('button', { name: 'Check My Resume Free' })).toBeInTheDocument();
  expect(screen.getByLabelText('Job Description')).toHaveValue('');
});
