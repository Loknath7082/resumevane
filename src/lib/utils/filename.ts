export function generateFilename(role: string, ext: 'pdf' | 'docx'): string {
  const sanitizedRole = role.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'Resume';
  const date = new Date().toISOString().split('T')[0];
  return `ResumeVane_${sanitizedRole}_${date}.${ext}`;
}