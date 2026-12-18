---
phase: 02-paid-mode-launch-weeks-5-8
plan: 10a
type: execute
wave: 7
depends_on: ["02-04", "02-05", "02-09"]
files_modified:
  - src/components/islands/MagicPassModal.tsx
  - src/components/islands/ToneSelector.tsx
  - src/components/islands/EvidenceInterviewer.tsx
  - src/components/ui/FocusRing.astro
  - src/components/ui/LiveRegion.astro
  - CHANGELOG.md
autonomous: true
requirements:
  - REQ-PAID-003
  - REQ-PAID-011
  - REQ-PAID-012
  - REQ-PAID-013
  - REQ-A11Y-001
  - REQ-A11Y-002
  - REQ-ENG-001
must_haves:
  truths:
    - "Magic Pass displays once with copy button and auto-saves to IndexedDB"
    - "Tone Selector presents 3 experience-level options (Fresher/Junior/Senior) with descriptions"
    - "Evidence Interviewer collects 2-3 factual answers and displays extracted facts"
    - "All interactive elements have visible focus outlines (WCAG AA 3:1 contrast)"
    - "Dynamic content announcements reach screen readers via aria-live regions"
  artifacts:
    - path: "src/components/islands/MagicPassModal.tsx"
      provides: "Modal showing pass once, copy button, IndexedDB save via idb"
      exports: ["MagicPassModal"]
    - path: "src/components/islands/ToneSelector.tsx"
      provides: "Radio group for 3 tone profiles with descriptions"
      exports: ["ToneSelector"]
    - path: "src/components/islands/EvidenceInterviewer.tsx"
      provides: "2-3 factual questions, answer input, fact extraction display"
      exports: ["EvidenceInterviewer"]
  key_links:
    - from: "src/components/islands/MagicPassModal.tsx"
      to: "src/lib/storage/idb.ts"
      via: "saves pass to IndexedDB via dbPromise"
      pattern: "dbPromise"
    - from: "src/components/islands/EvidenceInterviewer.tsx"
      to: "src/lib/ai/interviewerSchema.ts"
      via: "renders questions from InterviewQuestionsSchema"
      pattern: "InterviewQuestionsSchema"
</threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User → UI | Keyboard/screen reader interaction — semantic HTML required |
| UI → IndexedDB | Pass stored locally — cross-tab sync via storage event |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-36 | Information Disclosure | Pass visible in modal > once | mitigate | Modal shows pass once; copy button; auto-close; never in URL/logs |
| T-02-39 | Spoofing | Accessibility regression | mitigate | axe-core in CI; FocusRing/LiveRegion components enforced |

</threat_model>

<objective>
Create paid mode UI components: MagicPassModal, ToneSelector, EvidenceInterviewer with FocusRing/LiveRegion accessibility components.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Recommended Project Structure, UI components)

# Dependencies (paid mode components):
@src/components/islands/RazorpayCheckout.tsx (Plan 02-04)
@src/components/islands/TurnstileWidget.tsx (Plan 02-06)
@src/components/islands/SideBySideDiff.tsx (Plan 02-09)
@src/components/islands/PackDownloader.tsx (Plan 02-09)
@src/lib/storage/idb.ts (Plan 02-01)
@src/components/ui/FocusRing.astro, LiveRegion.astro (Phase 1)
</context>

<tasks>

<task type="auto">
  <name>Task 1: Create MagicPassModal React Island</name>
  <files>
    src/components/islands/MagicPassModal.tsx
  </files>
  <read_first>
    src/components/islands/MagicPassModal.tsx
    src/lib/storage/idb.ts
    src/components/islands/PDFExtractor.tsx
  </read_first>
  <action>
    Create src/components/islands/MagicPassModal.tsx as React Island (client:visible):

    1. Props: isOpen: boolean, onClose: () => void, pass: string, hash: string, credits: number
    2. Modal overlay with focus trap (accessibility)
    3. Displays: "Your Magic Pass (shown once — copy now)"
    4. Pass display: monospace, selectable, with copy button
    5. Copy button: navigator.clipboard.writeText(pass) → toast "Copied!"
    6. On mount: saveMagicPass(pass, hash, credits) via idb.ts dbPromise
    7. Cross-tab sync: listen for storage event, reload pass if changed
    8. Warning: "This pass will never be shown again. Save it securely."
    9. Close button → onClose()
    10. Focus management: trap focus in modal, restore on close

    Follow PDFExtractor.tsx pattern for island. Use idb.ts helpers for persistence.
    WCAG: FocusRing on all buttons, aria-modal="true", aria-labelledby for title.
  </action>
  <verify>
    <automated>grep -n "client:visible" src/components/islands/MagicPassModal.tsx && grep -n "saveMagicPass" src/components/islands/MagicPassModal.tsx && grep -n "navigator.clipboard" src/components/islands/MagicPassModal.tsx && grep -n "focus" src/components/islands/MagicPassModal.tsx && echo "MagicPassModal created"</automated>
  </verify>
  <acceptance_criteria>
    - src/components/islands/MagicPassModal.tsx exists with client:visible
    - Displays pass once with copy button
    - Saves to IndexedDB via idb.ts saveMagicPass()
    - Cross-tab sync via storage event listener
    - Focus trap and restore on open/close
    - WCAG compliant: FocusRing, aria-modal, aria-labelledby
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Magic Pass Modal displays pass once, copies to clipboard, persists in IndexedDB
  </done>
</task>

<task type="auto">
  <name>Task 2: Create ToneSelector React Island</name>
  <files>
    src/components/islands/ToneSelector.tsx
  </files>
  <read_first>
    src/components/islands/ToneSelector.tsx
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (TONE_PROFILES)
    src/components/islands/KeywordMatcher.tsx
  </read_first>
  <action>
    Create src/components/islands/ToneSelector.tsx as React Island (client:visible):

    1. Props: onSelect: (tone: 'fresher'|'junior'|'senior') => void, selected?: tone
    2. Radio group with 3 options:
       - Fresher: "Entry-level — academic projects, internships, eagerness to learn"
       - Junior (0-2 yr): "Early career — hands-on execution, specific tools, measurable impact"
       - Senior: "Experienced — leadership, architecture, mentoring, strategic outcomes"
    3. Each option: radio + label + description
    4. Keyboard accessible: Arrow keys navigate, Enter/Space selects
    5. Visual: selected state highlighted, FocusRing on focus
    6. onSelect called immediately on selection

    Use semantic <fieldset>/<legend> for radio group. Labels associated with inputs.
    Tone descriptions from TONE_PROFILES in promptTemplates.ts.
  </action>
  <verify>
    <automated>grep -n "client:visible" src/components/islands/ToneSelector.tsx && grep -n "fieldset\|legend" src/components/islands/ToneSelector.tsx && grep -n "fresher\|junior\|senior" src/components/islands/ToneSelector.tsx && echo "ToneSelector created"</automated>
  </verify>
  <acceptance_criteria>
    - src/components/islands/ToneSelector.tsx exists with client:visible
    - Radio group with 3 options (fresher/junior/senior) with descriptions
    - Semantic fieldset/legend for accessibility
    - Keyboard navigation (Arrow keys, Enter/Space)
    - FocusRing on focus, selected state visible
    - onSelect callback fires with tone value
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Tone Selector with 3 experience-level profiles, fully keyboard accessible
  </done>
</task>

<task type="auto">
  <name>Task 3: Create EvidenceInterviewer React Island</name>
  <files>
    src/components/islands/EvidenceInterviewer.tsx
  </files>
  <read_first>
    src/components/islands/EvidenceInterviewer.tsx
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 7)
    src/components/islands/KnockoutQuiz.tsx
  </read_first>
  <action>
    Create src/components/islands/EvidenceInterviewer.tsx as React Island (client:visible):

    1. Props: questions: InterviewQuestion[], onAnswer: (answers: InterviewAnswer[]) => void
    2. Renders 2-3 questions from interviewer (each has id, question, field, context)
    3. Each question: label with question text, context hint, textarea for answer
    4. Character counter (max 500 chars per answer)
    5. Submit button: validates all answered → calls onAnswer with [{questionId, answer}]
    6. After submit: shows "Extracting facts..." → displays extracted facts from server
    7. Keyboard accessible: Tab between fields, Enter in textarea = new line, Ctrl+Enter = submit
    8. LiveRegion for "Facts extracted" announcement

    Follow KnockoutQuiz.tsx pattern for question flow. Questions from InterviewQuestionsSchema.
    Field types: metric, scope, tech_stack, outcome, timeline — show as badges.
  </action>
  <verify>
    <automated>grep -n "client:visible" src/components/islands/EvidenceInterviewer.tsx && grep -n "textarea" src/components/islands/EvidenceInterviewer.tsx && grep -n "LiveRegion" src/components/islands/EvidenceInterviewer.tsx && grep -n "onAnswer" src/components/islands/EvidenceInterviewer.tsx && echo "EvidenceInterviewer created"</automated>
  </verify>
  <acceptance_criteria>
    - src/components/islands/EvidenceInterviewer.tsx exists with client:visible
    - Renders 2-3 questions with textareas
    - Shows question context (metric/scope/tech_stack/outcome/timeline)
    - Submit validates all answered, calls onAnswer
    - Displays extracted facts after submission
    - LiveRegion announces fact extraction
    - Keyboard accessible
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Evidence Interviewer collects 2-3 factual answers, displays extracted facts
  </done>
</task>

</tasks>

<verification>
- npm run check passes (TypeScript compiles)
- MagicPassModal: displays pass, copy button, saves to idb, cross-tab sync, focus trap
- ToneSelector: 3 radio options with labels/descriptions, keyboard accessible
- EvidenceInterviewer: renders 2-3 questions, textareas, submit → fact extraction display
- FocusRing styles applied to all interactive elements
- LiveRegion wraps dynamic content announcements
- axe-core scan passes on component test page
</verification>

<success_criteria>
- src/components/islands/MagicPassModal.tsx: displays pass, copy button, saves to idb, cross-tab sync
- src/components/islands/ToneSelector.tsx: 3 radio options with labels/descriptions, keyboard accessible
- src/components/islands/EvidenceInterviewer.tsx: renders 2-3 questions, textareas, submit → fact extraction display
- FocusRing and LiveRegion used in all three components
- CHANGELOG.md updated
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-10a-SUMMARY.md when done
</output>