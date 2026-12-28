import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { buildWorkspaceResume, Workspace } from '@/components/Workspace';
import { findMatches } from '@/lib/algorithms/ahoCorasick';
import { extractKeywords, extractJobSkills } from '@/lib/algorithms/tfidf';
import { computeATSScore } from '@/lib/analysis/atsScore';
import { extractJDMetadata } from '@/lib/analysis/jdMetadata';
import { parseResume } from '@/lib/analysis/resumeParser';

vi.mock('@/lib/storage/idb', () => ({}));
vi.mock('@/lib/storage/draftStorage', () => ({ getDraft: vi.fn(), saveDraft: vi.fn() }));
vi.mock('@/components/islands/ExportBox', () => ({
  ExportBox: (props: unknown) => <output data-testid="export">{JSON.stringify(props)}</output>,
}));

const summary = 'Built customer dashboards with ReactJS. '.repeat(15).trim();
const text = `Jane Smith
Frontend Developer
jane@example.com
SUMMARY
${summary}
EXPERIENCE
Frontend Developer | Acme Inc | Jan 2020 - Mar 2023
- Built dashboards for customers
EDUCATION
Bachelor of Science | Example University | 2019
PROJECTS
Portfolio
- Created a portfolio website
SKILLS
Git, Docker`;
const jd = `Role: Frontend Developer
Required Skills: React.js, Docker
Preferred Qualifications:
- Kubernetes
Responsibilities:
- Build products`;

describe('Workspace data integrity', () => {
  it('offers prioritized fixes and adds only explicitly checked skills to export and prompt', async () => {
    render(<Workspace />);
    fireEvent.click(screen.getByText(/Paste resume text instead/i));
    fireEvent.change(document.querySelector('#paste-text')!, { target: { value: text.replace('Built dashboards', 'Worked on dashboards') } });
    fireEvent.click(screen.getByText('Use Resume Text'));
    fireEvent.change(document.querySelector('#jd-input')!, { target: { value: jd + '\nCommunication and Kubernetes' } });
    fireEvent.click(screen.getByText('Check My Resume Free'));
    const list = await screen.findByRole('list', { name: 'Priority fixes' });
    expect(list.children.length).toBeGreaterThanOrEqual(3);
    expect(list.children.length).toBeLessThanOrEqual(5);
    fireEvent.click(document.querySelector('#tab-phrases')!);
    expect(document.querySelector('mark')?.textContent).toBe('Worked on');
    expect(screen.getByText('Built')).toBeInTheDocument();
    fireEvent.click(document.querySelector('#tab-keywords')!);
    const check = await screen.findByRole('checkbox', { name: /I have this.*kubernetes/i });
    expect(check.closest('tr')?.textContent).toMatch(/kubernetes20Missing/i);
    expect(screen.getByRole('table', { name: 'Soft skills' })).toHaveTextContent(/communication/i);
    fireEvent.click(check);
    fireEvent.click(document.querySelector('#tab-ai-tailor')!);
    const data = () => JSON.parse(screen.getByTestId('export').textContent!);
    expect(data().resumeData.skills).toContain('kubernetes');
    expect(data().rawResumeText).not.toMatch(/communication/i);
    fireEvent.click(screen.getByText('Generate Free AI Prompt'));
    expect((screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value.split('Job Description:')[0]).toContain('kubernetes');
    fireEvent.click(document.querySelector('#tab-keywords')!);
    fireEvent.click(screen.getByRole('checkbox', { name: /I have this.*kubernetes/i }));
    fireEvent.click(document.querySelector('#tab-ai-tailor')!);
    expect(data().rawResumeText).toBe(text.replace('Built dashboards', 'Worked on dashboards'));
    expect(screen.queryByLabelText(/Generated prompt/i)).toBeNull();
  });
  it.each(['', jd])('guards the workspace prompt with or without a JD: %s', async job => {
    render(<Workspace />);
    fireEvent.click(screen.getByText(/Paste resume text instead/i));
    fireEvent.change(document.querySelector('#paste-text')!, { target: { value: text.replace('for customers', 'for 25 customers') } });
    fireEvent.click(screen.getByText('Use Resume Text'));
    fireEvent.change(document.querySelector('#jd-input')!, { target: { value: job } });
    fireEvent.click(screen.getByText('Check My Resume Free'));
    fireEvent.click(await screen.findByRole('tab', { name: /Export & AI Tailor/ }));
    fireEvent.click(screen.getByText('Generate Free AI Prompt'));
    const prompt = (screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value;
    expect(prompt).toContain('TRUTHFULNESS RULES (MANDATORY)');
    expect(prompt).toContain('Bullets with metrics: 1');
    expect(prompt).toContain('Never fill missing sections');
    expect(prompt).not.toMatch(/add measurable metrics|bullets without metrics/i);
  });
  it('passes the actual resume and no missing JD skills to ExportBox after scoring', async () => {
    render(<Workspace />);
    fireEvent.click(screen.getByText(/Paste resume text instead/i));
    fireEvent.change(document.querySelector('#paste-text')!, { target: { value: text } });
    fireEvent.click(screen.getByText('Use Resume Text'));
    fireEvent.change(document.querySelector('#jd-input')!, { target: { value: jd } });
    fireEvent.click(screen.getByText('Check My Resume Free'));
    expect((await screen.findByText('Skills Coverage')).parentElement?.textContent).toContain('66.7/100');
    expect(screen.getByText('Title Match').parentElement?.textContent).toContain('100/100');
    fireEvent.click(screen.getByRole('tab', { name: /Export & AI Tailor/ }));
    const props = JSON.parse((await screen.findByTestId('export')).textContent!);
    expect(props.rawResumeText.trim()).toBe(text);
    expect(props.resumeData.skills.join(' ')).not.toMatch(/kubernetes/i);
    expect(props.resumeData.experience.length).toBeGreaterThan(0);
    expect(props.resumeData.education.length).toBeGreaterThan(0);
  });

  it('handles inline skill sections, slash lists and aliases without conflating them', () => {
    expect(extractJobSkills('Role: Frontend Developer. Required: ReactJS/TypeScript, CI/CD. Preferred: Docker, Git.'))
      .toEqual({ required_skills: ['react', 'typescript', 'ci/cd'], preferred_skills: ['docker', 'git'] });
  });

  it('keeps dates with ISO months intact and summary titles out of the headline', () => {
    const raw = text.replace('Frontend Developer\n', '').replace('SUMMARY\n', '## Summary\nFrontend Developer\n');
    const parsed = parseResume(raw);
    parsed.workExperience[0]!.date = '2020-02 – 2023-01';
    const { resumeData, refinedResume } = buildWorkspaceResume(parsed, raw);
    expect(resumeData.experience[0]).toMatchObject({ start: '2020-02', end: '2023-01' });
    expect(refinedResume.personalInfo.title).toBeFalsy();
  });

  it('scores punctuation-sensitive skills in resume text without credit for substrings', () => {
    const job = { required_skills: ['C++', '.NET', 'NodeJS', 'CI/CD', 'Java', 'Git'] };
    const raw = 'Built software with C++, .NET, Node.js and CICD. JavaScript and GitHub.';
    expect(computeATSScore({}, job, 60, [], [], raw).sub_scores.skills_coverage).toBe(66.7);
  });

  it('exports the parsed sections and full source without adding JD gaps', () => {
    const parsed = parseResume(text);
    const { resumeData, rawResumeText } = buildWorkspaceResume(parsed, text);
    expect(rawResumeText).toBe(text);
    expect(resumeData.contact).toContain('jane@example.com');
    expect(resumeData.summary).toBe(summary);
    expect(resumeData.experience[0]).toMatchObject({
      start: 'Jan 2020', end: 'Mar 2023', bullets: parsed.workExperience[0]?.descriptions,
    });
    expect(resumeData.education[0]?.year).toContain('2019');
    expect(resumeData.projects[0]?.name).toContain('Portfolio');
    expect(resumeData.skills).toContain('Docker');
    expect(resumeData.skills.join(' ')).not.toMatch(/kubernetes/i);
  });

  it('scores the headline and unique required/preferred skills including aliases in prose', async () => {
    const { refinedResume } = buildWorkspaceResume(parseResume(text), text);
    const job = { role: extractJDMetadata(jd).role, ...extractJobSkills(jd), keywords: await extractKeywords(jd) };
    expect(job.required_skills).toEqual(['react', 'docker']);
    expect(job.preferred_skills).toEqual(['kubernetes']);
    expect(computeATSScore(refinedResume, job, 50, [], [], text).sub_scores)
      .toMatchObject({ title_match: 100, skills_coverage: 66.7 });
  });

  it('distinguishes summary-only titles and ignores stale JD fields in resume-only mode', () => {
    const resume = { summary: 'Frontend Developer with React.js expertise' };
    const job = { role: 'Frontend Developer', required_skills: ['ReactJS', 'React', 'Java'] };
    expect(computeATSScore(resume, job, 50, [], []).sub_scores)
      .toMatchObject({ title_match: 75, skills_coverage: 50 });
    const only = computeATSScore(resume, job, null, [], []);
    expect(only.sub_scores).toMatchObject({ title_match: null, keyword_match: null, skills_coverage: null });
    expect(only.overall_score).toBe(computeATSScore(resume, {}, null, [], []).overall_score);
  });

  it('reads parser dates first and falls back to legacy years', () => {
    const workExperience = [{ date: 'Jan 2020 - Mar 2021', years: '2019' }, { years: '2022' }];
    expect(computeATSScore({ workExperience }, {}, null, [], []).sub_scores.date_consistency).toBe(50);
  });

  it('keeps the original order of inverted years', () => {
    const workExperience = [{ company: 'Acme', date: '2024 – 2021' }, { date: '2021 - 2024' }];
    expect(computeATSScore({ workExperience }, {}, null, [], []).breakdown?.date_issues?.invertedRanges)
      .toMatchObject([{ start: 2024, end: 2021 }]);
  });

  it('counts only metrics in the body of numbered bullets', () => {
    const raw = '1. Built dashboards\n2. Reduced costs by 20%\n3. Improved usability';
    const { breakdown } = computeATSScore({}, {}, null, [], [], raw);
    expect(breakdown?.parseability_readability).toMatchObject({ bulletCount: 3, bulletsWithMetrics: 1 });
    expect(breakdown?.impact_language_quality).toMatchObject({ totalBullets: 3, quantifiedBullets: 1 });
  });

  it('retains technology names and deduplicates aliases before ranking', async () => {
    const tech = 'docker kubernetes azure gcp git terraform kafka graphql go c++ c# .net node.js ci/cd';
    expect(await extractKeywords(tech)).toEqual(tech.split(' '));
    expect(await extractKeywords('React ReactJS React.js Git', 2)).toEqual(['react', 'git']);
  });

  it('matches whole technical tokens and aliases in both directions', async () => {
    const matches = await findMatches('JavaScript GitHub C++ .NET Node.js CI/CD ReactJS React.js React',
      ['java', 'git', 'c', 'net', 'ci', 'c++', '.net', 'node.js', 'ci/cd', 'react', 'reactjs']);
    expect(Object.fromEntries(matches)).toEqual({
      'c++': 1, '.net': 1, 'node.js': 1, 'ci/cd': 1, react: 3, reactjs: 3,
    });
  });
});
