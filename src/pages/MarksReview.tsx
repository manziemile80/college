import { useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CheckCircle, Loader2, RefreshCw, Search, XCircle } from '@/lib/icons';
import { toast } from 'sonner';
import {
  MARK_STATUS_BADGES,
  MARK_STATUS_LABELS,
  canPublishSubmission,
  canReviewSubmission,
  type MarkSubmission,
  type MarkSubmissionStatus,
} from '@/lib/marksWorkflow';

interface ClassRow { id: string; name: string; }
interface SubjectRow { id: string; name: string; code: string; }
interface ProfileRow { user_id: string; full_name: string; email: string; }
interface MarkRow { id: string; student_id: string; cat_score: number; exam_score: number; remarks: string | null; students?: { first_name: string; last_name: string; student_id: string } | null; }

const TERMS: Array<{ value: '' | 'term1' | 'term2' | 'term3'; label: string }> = [
  { value: '', label: 'All terms' }, { value: 'term1', label: 'Term 1' }, { value: 'term2', label: 'Term 2' }, { value: 'term3', label: 'Term 3' },
];
const STATUSES: Array<{ value: '' | MarkSubmissionStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'resubmitted', label: 'Resubmitted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'approved', label: 'Approved' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
];

export default function MarksReview() {
  const { can, roles } = useAuth();
  const isDos = roles.includes('dos') || roles.includes('admin');
  const canApprove = can('marks.approve') && isDos;
  const canReject = can('marks.reject') && isDos;
  const canPublish = can('results.publish') && isDos;

  const [submissions, setSubmissions] = useState<MarkSubmission[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selectedMarks, setSelectedMarks] = useState<MarkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | MarkSubmissionStatus>('pending_review');
  const [termFilter, setTermFilter] = useState<'' | 'term1' | 'term2' | 'term3'>('');
  const [comment, setComment] = useState('');

  const selected = useMemo(() => submissions.find((s) => s.id === selectedId) ?? null, [submissions, selectedId]);

  const load = async () => {
    setLoading(true);
    const [subRes, classRes, subjectRes, profileRes] = await Promise.all([
      (supabase as any).from('mark_submissions').select('*').order('submitted_at', { ascending: false, nullsFirst: false }).order('updated_at', { ascending: false }),
      supabase.from('classes').select('id, name').order('name'),
      supabase.from('subjects').select('id, name, code').order('name'),
      supabase.from('profiles').select('user_id, full_name, email'),
    ]);
    if (subRes.error) toast.error(subRes.error.message);
    setSubmissions((subRes.data as MarkSubmission[]) || []);
    setClasses((classRes.data as ClassRow[]) || []);
    setSubjects((subjectRes.data as SubjectRow[]) || []);
    setProfiles((profileRes.data as ProfileRow[]) || []);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    if (!selectedId) { setSelectedMarks([]); return; }
    setLoadingMarks(true);
    (supabase.from('marks') as any)
      .select('id, student_id, cat_score, exam_score, remarks, students(first_name, last_name, student_id)')
      .eq('submission_id', selectedId)
      .order('created_at')
      .then(({ data, error }: any) => {
        if (error) toast.error(error.message);
        setSelectedMarks((data as MarkRow[]) || []);
        setLoadingMarks(false);
      });
  }, [selectedId]);

  useEffect(() => { setComment(selected?.review_comments || ''); }, [selected?.id, selected?.review_comments]);

  const className = (id: string) => classes.find((c) => c.id === id)?.name || id;
  const subjectName = (id: string) => {
    const s = subjects.find((x) => x.id === id);
    return s ? `${s.name} (${s.code})` : id;
  };
  const teacherName = (id: string) => {
    const p = profiles.find((x) => x.user_id === id);
    return p?.full_name || p?.email || id;
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return submissions.filter((s) => {
      if (statusFilter && s.status !== statusFilter) return false;
      if (termFilter && s.term !== termFilter) return false;
      if (!q) return true;
      return `${className(s.class_id)} ${subjectName(s.subject_id)} ${teacherName(s.teacher_id)} ${s.academic_year} ${s.status}`.toLowerCase().includes(q);
    });
  }, [submissions, statusFilter, termFilter, search, classes, subjects, profiles]);

  const runAction = async (action: 'approve' | 'reject' | 'publish') => {
    if (!selected) return;
    if (action === 'reject' && !comment.trim()) return toast.error('Please provide a reason or correction comments before rejecting.');
    const rpc = action === 'publish' ? 'publish_marks_submission' : 'review_marks_submission';
    const args = action === 'publish'
      ? { _submission_id: selected.id }
      : { _submission_id: selected.id, _decision: action, _comments: comment.trim() || null };
    setActing(action);
    const { error } = await (supabase.rpc as any)(rpc, args);
    setActing(null);
    if (error) return toast.error(error.message);
    toast.success(action === 'approve' ? 'Marks approved' : action === 'reject' ? 'Marks returned for correction' : 'Official results published');
    await load();
  };

  return (
    <DashboardLayout>
      <div className="d-flex flex-column gap-4">
        <PageHeader
          eyebrow="Academic Supervision"
          title="Marks Review"
          description="Review teacher submissions, return them for correction, approve them, and publish official results."
          actions={<button type="button" className="btn btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={() => void load()}><RefreshCw /> Refresh</button>}
        />

        <div className="card">
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-md-4">
                <label className="form-label">Search</label>
                <div className="input-group">
                  <span className="input-group-text bg-white border-secondary-subtle"><Search className="text-secondary" /></span>
                  <input className="form-control border-secondary-subtle" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Teacher, class, subject..." />
                </div>
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label">Status</label>
                <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)}>
                  {STATUSES.map((s) => <option key={s.value || 'all'} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label">Term</label>
                <select className="form-select" value={termFilter} onChange={(e) => setTermFilter(e.target.value as any)}>
                  {TERMS.map((t) => <option key={t.value || 'all'} value={t.value}>{t.label}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-12 col-lg-5">
            <div className="card h-100">
              <div className="card-header py-3 border-bottom border-secondary-subtle">
                <h5 className="mb-0 fw-semibold">Submissions</h5>
              </div>
              <div className="card-body p-0">
                {loading ? (
                  <div className="d-flex justify-content-center py-5"><span className="spinner-border text-success" role="status" /></div>
                ) : filtered.length === 0 ? (
                  <div className="p-4 text-muted bd-fs-sm">No submissions match the current filters.</div>
                ) : (
                  <div className="list-group list-group-flush">
                    {filtered.map((s) => (
                      <button key={s.id} type="button" className={`list-group-item list-group-item-action text-start ${selectedId === s.id ? 'active' : ''}`} onClick={() => setSelectedId(s.id)}>
                        <div className="d-flex justify-content-between gap-2">
                          <div>
                            <div className="fw-semibold">{className(s.class_id)} · {subjectName(s.subject_id)}</div>
                            <div className={`bd-fs-sm ${selectedId === s.id ? 'text-white-50' : 'text-muted'}`}>{teacherName(s.teacher_id)} · {s.term.replace('term', 'Term ')} {s.academic_year}</div>
                          </div>
                          <span className={`badge align-self-start ${selectedId === s.id ? 'text-bg-light' : MARK_STATUS_BADGES[s.status]}`}>{MARK_STATUS_LABELS[s.status]}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <div className="card h-100">
              <div className="card-header py-3 border-bottom border-secondary-subtle d-flex justify-content-between align-items-center gap-2 flex-wrap">
                <h5 className="mb-0 fw-semibold">Submission details</h5>
                {selected && <span className={`badge ${MARK_STATUS_BADGES[selected.status]}`}>{MARK_STATUS_LABELS[selected.status]}</span>}
              </div>
              <div className="card-body d-flex flex-column gap-3">
                {!selected ? (
                  <p className="text-muted mb-0">Select a submission to review.</p>
                ) : (
                  <>
                    <div className="row g-2 bd-fs-sm">
                      <div className="col-sm-6"><span className="text-muted">Class:</span> <span className="fw-medium">{className(selected.class_id)}</span></div>
                      <div className="col-sm-6"><span className="text-muted">Subject:</span> <span className="fw-medium">{subjectName(selected.subject_id)}</span></div>
                      <div className="col-sm-6"><span className="text-muted">Teacher:</span> <span className="fw-medium">{teacherName(selected.teacher_id)}</span></div>
                      <div className="col-sm-6"><span className="text-muted">Period:</span> <span className="fw-medium">{selected.term.replace('term', 'Term ')} {selected.academic_year}</span></div>
                    </div>

                    <div>
                      <label className="form-label">Review / correction comments</label>
                      <textarea className="form-control" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Required when rejecting. Optional when approving." disabled={!canReviewSubmission(selected.status) || (!canApprove && !canReject)} />
                    </div>

                    <div className="d-flex gap-2 flex-wrap">
                      {canApprove && canReviewSubmission(selected.status) && (
                        <button type="button" className="btn btn-success d-inline-flex align-items-center gap-1" disabled={acting !== null} onClick={() => void runAction('approve')}>
                          {acting === 'approve' ? <span className="spinner-border spinner-border-sm" /> : <CheckCircle />} Approve
                        </button>
                      )}
                      {canReject && canReviewSubmission(selected.status) && (
                        <button type="button" className="btn btn-outline-danger d-inline-flex align-items-center gap-1" disabled={acting !== null} onClick={() => void runAction('reject')}>
                          {acting === 'reject' ? <span className="spinner-border spinner-border-sm" /> : <XCircle />} Reject / Return
                        </button>
                      )}
                      {canPublish && canPublishSubmission(selected.status) && (
                        <button type="button" className="btn btn-primary d-inline-flex align-items-center gap-1" disabled={acting !== null} onClick={() => void runAction('publish')}>
                          {acting === 'publish' ? <span className="spinner-border spinner-border-sm" /> : <CheckCircle />} Publish Official Results
                        </button>
                      )}
                    </div>

                    <div className="table-responsive">
                      {loadingMarks ? (
                        <div className="d-flex justify-content-center py-4"><span className="spinner-border spinner-border-sm text-success" role="status" /></div>
                      ) : (
                        <table className="table table-sm align-middle mb-0">
                          <thead><tr><th>Student</th><th className="text-center">CAT</th><th className="text-center">Exam</th><th className="text-end">Total</th></tr></thead>
                          <tbody>
                            {selectedMarks.length === 0 ? (
                              <tr><td colSpan={4} className="text-muted">No marks found for this submission.</td></tr>
                            ) : selectedMarks.map((m) => {
                              const total = Number(m.cat_score) + Number(m.exam_score);
                              const name = m.students ? `${m.students.first_name} ${m.students.last_name}` : m.student_id;
                              return (
                                <tr key={m.id}>
                                  <td>{name}<div className="text-muted bd-fs-xs">{m.students?.student_id || ''}</div></td>
                                  <td className="text-center">{Number(m.cat_score).toFixed(1)}</td>
                                  <td className="text-center">{Number(m.exam_score).toFixed(1)}</td>
                                  <td className={`text-end fw-semibold ${total >= 50 ? 'text-success' : 'text-danger'}`}>{total.toFixed(1)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
