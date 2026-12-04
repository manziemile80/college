export const MARK_SUBMISSION_STATUSES = [
  'draft',
  'pending_review',
  'rejected',
  'resubmitted',
  'approved',
  'published',
] as const;

export type MarkSubmissionStatus = (typeof MARK_SUBMISSION_STATUSES)[number];

export interface MarkSubmission {
  id: string;
  class_id: string;
  subject_id: string;
  term: 'term1' | 'term2' | 'term3';
  academic_year: string;
  teacher_id: string;
  status: MarkSubmissionStatus;
  review_comments: string | null;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export const MARK_STATUS_LABELS: Record<MarkSubmissionStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending Review',
  rejected: 'Rejected',
  resubmitted: 'Resubmitted',
  approved: 'Approved',
  published: 'Published',
};

export const MARK_STATUS_BADGES: Record<MarkSubmissionStatus, string> = {
  draft: 'text-bg-secondary',
  pending_review: 'text-bg-warning',
  rejected: 'text-bg-danger',
  resubmitted: 'text-bg-info',
  approved: 'text-bg-success',
  published: 'text-bg-primary',
};

export function canTeacherEditMarks(status: MarkSubmissionStatus | null | undefined): boolean {
  return !status || status === 'draft' || status === 'rejected';
}

export function submissionStatusAfterSubmit(
  status: MarkSubmissionStatus | null | undefined,
): Extract<MarkSubmissionStatus, 'pending_review' | 'resubmitted'> | null {
  if (!status || status === 'draft') return 'pending_review';
  if (status === 'rejected') return 'resubmitted';
  return null;
}

export function canReviewSubmission(status: MarkSubmissionStatus): boolean {
  return status === 'pending_review' || status === 'resubmitted';
}

export function canPublishSubmission(status: MarkSubmissionStatus): boolean {
  return status === 'approved';
}
