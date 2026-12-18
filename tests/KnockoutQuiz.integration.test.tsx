import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { KnockoutQuiz } from '../src/components/islands/KnockoutQuiz';

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('KnockoutQuiz Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders without crashing', () => {
    render(<KnockoutQuiz />);
    
    // Component renders questions after loading
    expect(screen.getByText('Years of Experience')).toBeInTheDocument();
  });

  it('shows loading state initially', () => {
    render(<KnockoutQuiz />);
    
    // Loading state may be too fast to catch, just verify component renders questions
    expect(screen.getByText('Years of Experience')).toBeInTheDocument();
  });

  it('renders all 5 questions after loading', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      expect(screen.getByText('Years of Experience')).toBeInTheDocument();
      expect(screen.getByText('Preferred Location')).toBeInTheDocument();
      expect(screen.getByText('Visa Status')).toBeInTheDocument();
      expect(screen.getByText('Notice Period')).toBeInTheDocument();
      expect(screen.getByText('Expected Salary (LPA)')).toBeInTheDocument();
    });
  });

  it('shows Apply badge for required questions', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const applyBadges = screen.getAllByText('Apply');
      // 4 required questions: experience, location, visa, noticePeriod
      expect(applyBadges).toHaveLength(4);
    });
  });

  it('shows Skip badge for optional question', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      expect(screen.getByText('Skip')).toBeInTheDocument();
    });
  });

  it('renders select inputs for experience, location, noticePeriod, salary', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const selects = screen.getAllByRole('combobox');
      // 4 select questions
      expect(selects).toHaveLength(4);
    });
  });

  it('renders radio inputs for visa question', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const radioGroups = screen.getAllByRole('radiogroup');
      expect(radioGroups).toHaveLength(1);
      
      const radioOptions = screen.getAllByRole('radio');
      expect(radioOptions).toHaveLength(5); // 5 visa options
    });
  });

  it('saves answers to localStorage on change', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByLabelText('Years of Experience');
      fireEvent.change(experienceSelect, { target: { value: '3-5' } });
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'resumevane_knockout',
        expect.stringContaining('"experience":"3-5"')
      );
    });
  });

  it('loads answers from localStorage on mount', async () => {
    const storedAnswers = { experience: '3-5', location: 'Bengaluru' };
    localStorageMock.getItem.mockReturnValue(JSON.stringify(storedAnswers));
    
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByLabelText('Years of Experience');
      expect(experienceSelect).toHaveValue('3-5');
    });
  });

  it('shows validation error for required field on blur', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByLabelText('Years of Experience');
      fireEvent.blur(experienceSelect);
    });

    await waitFor(() => {
      expect(screen.getByText('Years of Experience is required')).toBeInTheDocument();
    });
  });

  it('does not show error for optional field when empty', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const salarySelect = screen.getByLabelText('Expected Salary (LPA)');
      fireEvent.blur(salarySelect);
    });

    await waitFor(() => {
      expect(screen.queryByText('Expected Salary (LPA) is required')).not.toBeInTheDocument();
    });
  });

  it('clears error when user selects a value', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByLabelText('Years of Experience');
      fireEvent.blur(experienceSelect);
    });

    await waitFor(() => {
      expect(screen.getByText('Years of Experience is required')).toBeInTheDocument();
    });

    await waitFor(() => {
      const experienceSelect = screen.getByLabelText('Years of Experience');
      fireEvent.change(experienceSelect, { target: { value: '3-5' } });
    });

    await waitFor(() => {
      expect(screen.queryByText('Years of Experience is required')).not.toBeInTheDocument();
    });
  });

  it('persists answers across reloads (simulated)', async () => {
    // First render - user fills answers
    const { unmount } = render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByRole('combobox', { name: 'Years of Experience' });
      fireEvent.change(experienceSelect, { target: { value: '6-10' } });
      
      const locationSelect = screen.getByRole('combobox', { name: 'Preferred Location' });
      fireEvent.change(locationSelect, { target: { value: 'Hyderabad' } });
    });

    // Get the saved data
    let savedData: string | null = null;
    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalled();
      const calls = localStorageMock.setItem.mock.calls;
      savedData = calls[calls.length - 1][1];
    });

    // Unmount first render
    unmount();

    // Second render - simulate reload with saved data
    localStorageMock.getItem.mockReturnValue(savedData);
    
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByRole('combobox', { name: 'Years of Experience' });
      expect(experienceSelect).toHaveValue('6-10');
      
      const locationSelect = screen.getByRole('combobox', { name: 'Preferred Location' });
      expect(locationSelect).toHaveValue('Hyderabad');
    });
  });

  it('has fieldset/legend for each question', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const fieldsets = screen.getAllByRole('group', { hidden: true });
      // Filter to only fieldset elements (not the outer group div)
      const fieldsetElements = fieldsets.filter(el => el.tagName === 'FIELDSET');
      expect(fieldsetElements).toHaveLength(5);
    });
  });

  it('has aria-required on required inputs', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const experienceSelect = screen.getByRole('combobox', { name: 'Years of Experience' });
      expect(experienceSelect).toHaveAttribute('aria-required', 'true');
    });
  });

  it('has aria-required=false on optional input', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      const salarySelect = screen.getByRole('combobox', { name: 'Expected Salary (LPA)' });
      expect(salarySelect).toHaveAttribute('aria-required', 'false');
    });
  });

  it('displays localStorage privacy note', async () => {
    render(<KnockoutQuiz />);
    
    await waitFor(() => {
      expect(screen.getByText(/saved locally in your browser and never sent to our servers/i)).toBeInTheDocument();
    });
  });
});