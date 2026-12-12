/**
 * Ensures internal admin/teacher email addresses are never leaked in
 * student-facing or public UI/API responses while preserving institutional labels.
 */
export function sanitizePublicActorLabel(
  actor?: string | null,
  fallback = 'School Administration'
): string {
  const clean = typeof actor === 'string' ? actor.trim() : '';
  if (!clean || clean.includes('@')) {
    return fallback;
  }
  return clean;
}

/**
 * Strips/masks admin email actor fields from any record returned to students or public routes.
 */
export function sanitizeRecordForStudentPortal<T extends Record<string, any>>(
  record: T,
  actorFallback = 'School Administration'
): T {
  const copy: Record<string, any> = { ...record };
  for (const field of ['updatedBy', 'markedBy', 'createdBy', 'publishedBy', 'verifiedBy', 'collectedBy', 'recordedBy']) {
    if (typeof copy[field] === 'string' && copy[field].includes('@')) {
      copy[field] = actorFallback;
    }
  }
  return copy as T;
}
