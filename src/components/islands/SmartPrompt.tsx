'use client';

import { useState } from 'react';
import { buildFreePrompt } from '../../lib/ai/promptTemplates';
import type { SlopSignal } from '../../lib/algorithms/slopRules';

interface SmartPromptProps {
  resumeText: string;
  jdText: string;
  matchedKeywords: string[];
  slopSignals: SlopSignal[];
}

type ExperienceLevel = 'fresher' | 'junior' | 'senior';

const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  fresher: 'Fresher (0 years)',
  junior: 'Junior (0-2 years)',
  senior: 'Senior (3+ years)',
};

const EXPERIENCE_LEVEL_DESCRIPTIONS: Record<ExperienceLevel, string> = {
  fresher: 'Focus on academic projects, internships, coursework, and learning potential',
  junior: 'Focus on early career contributions, specific skills, and growth trajectory',
  senior: 'Focus on leadership, architecture, business impact, and mentorship',
};

export function SmartPrompt({ resumeText, jdText, matchedKeywords, slopSignals }: SmartPromptProps) {
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('junior');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [copied, setCopied] = useState(false);

  const handleGenerate = () => {
    const prompt = buildFreePrompt(resumeText, jdText, experienceLevel, matchedKeywords, slopSignals);
    setGeneratedPrompt(prompt);
    setCopied(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const isReady = resumeText.trim().length > 0 && jdText.trim().length > 0;

  return (
    <section className="space-y-4" aria-live="polite" aria-label="Smart Prompt Generator">
      <h3 className="text-lg font-semibold text-gray-900">Smart Prompt Generator</h3>
      
      <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-medium text-gray-900">Experience Level</h4>
        <div className="space-y-2" role="radiogroup" aria-label="Select experience level">
          {(['fresher', 'junior', 'senior'] as ExperienceLevel[]).map(level => (
            <label key={level} className="flex items-center space-x-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="radio"
                name="experienceLevel"
                value={level}
                checked={experienceLevel === level}
                onChange={() => setExperienceLevel(level)}
                className="w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
              />
              <div>
                <span className="font-medium text-gray-900">{EXPERIENCE_LEVEL_LABELS[level]}</span>
                <p className="text-xs text-gray-500 mt-0.5">{EXPERIENCE_LEVEL_DESCRIPTIONS[level]}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={handleGenerate}
        disabled={!isReady}
        className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
      >
        Generate Prompt
      </button>

      {generatedPrompt && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-900">Generated Prompt</h4>
            <button
              onClick={handleCopy}
              disabled={copied}
              className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:bg-green-100 disabled:text-green-700 transition-colors"
              aria-live="polite"
            >
              {copied ? '✓ Copied!' : 'Copy to Clipboard'}
            </button>
          </div>
          <textarea
            value={generatedPrompt}
            readOnly
            className="w-full min-h-[200px] p-3 border border-gray-300 rounded-lg font-mono text-sm bg-white resize-y"
            aria-label="Generated prompt - copy to use with your AI tool"
          />
          <p className="text-xs text-gray-500">
            Copy this prompt and paste it into your preferred AI tool (ChatGPT, Claude, etc.) to get tailored resume bullets.
          </p>
        </div>
      )}

      {!generatedPrompt && !isReady && (
        <p className="text-gray-500 text-center py-4">Enter resume text and job description to enable prompt generation.</p>
      )}
    </section>
  );
}