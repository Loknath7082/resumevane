export function generateFilename(role: string, ext: 'pdf' | 'docx'): string {
  const sanitizedRole = role.replace(/\s+/g, '_');
  const date = new Date().toISOString().split('T')[0];
  return `ResumeVane_${sanitizedRole}_${date}.${ext}`;
}