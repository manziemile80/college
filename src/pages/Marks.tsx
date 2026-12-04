import { useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { buildScope, scopedById, type Scope } from '@/lib/scope';
import { ClipboardList, Loader2, Save, Search, Send } from '@/lib/icons';
import { toast } from 'sonner';
import {
  MARK_STATUS_BADGES,
  MARK_STATUS_LABELS,
  canTeacherEditMarks,
  submissionStatusAfterSubmit,
  type MarkSubmission,
  type MarkSubmissionStatus,
} from '@/lib/marksWorkflow';

interface Student { id: string; first_name: string; last_name: string; student_id: string; class_id: string | null; }
interface Subject { id: string; name: string; code: string; }
interface ClassRow { id: string; name: string; }
interface MarkRow { id?: string; student_id: string; cat_score: number; exam_score: number; remarks: string | null; teacher_id?: string; submission_id?: string | null; }

const TERM_LABELS: Record<string, string> = { term1: 'Term 1', term2: 'Term 2', term3: 'Term 3' };

export default function Marks() {
  const { user, roles, can } = useAuth();
  const [scope, setScope] = useState<Scope | null>(null);
  const currentYear = `${new Date().getFullYear()}`;
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [term, setTerm] = useState<'term1' | 'term2' | 'term3'>('term1');
  const [year, setYear] = useState(currentYear);
  const [marks, setMarks] = useState<Record<string, MarkRow>>({});
  const [submission, setSubmission] = useState<MarkSubmission | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isPrivileged = roles.includes('admin');
  const canEnter = can('marks.enter') && (isPrivileged || roles.includes('teacher'));
  const status: MarkSubmissionStatus | null = submission?.status ?? null;
  const editable = canEnter && canTeacherEditMarks(status) && (!submission || submission.teacher_id === user?.id || isPrivileged);
  const canSubmit = can('marks.submit') && !!submission && submissionStatusAfterSubmit(status) !== null && submission.teacher_id === user?.id;

  useEffect(() => {
    let cancelled = false;
    buildScope(supabase, user?.id, roles).then((s) => { if (!cancelled) setScope(s); });
    return () => { cancelled = true; };
  }, [user?.id, roles]);

  useEffect(() => {
    if (!scope) return;
    (async () => {
      const [c, s] = await Promise.all([
        supabase.from('classes').select('id, name').order('name'),
        supabase.from('subjects').select('id, name, code').order('name'),
      ]);
      setClasses(scopedById(c.data || [], scope.classIds));
      setSubjects(scopedById(s.data || [], scope.subjectIds));
    })();
  }, [scope]);

  useEffect(() => {
    if (scope && classId && scope.classIds !== null && !scope.classIds.includes(classId)) setClassId('');
  }, [scope, classId]);

  useEffect(() => {
    if (!classId || !scope) { setStudents([]); return; }
    (async () => {
      const { data } = await supabase.from('students').select('id, first_name, last_name, student_id, class_id').eq('class_id', classId).order('last_name');
      setStudents(scope.studentIds === null ? data || [] : (data || []).filter((s) => scope.studentIds!.includes(s.id)));
    })();
  }, [classId, scope]);

  useEffect(() => {
    if (!classId || !subjectId || !scope) { setMarks({}); setSubmission(null); return; }
    void fetchMarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, subjectId, term, year, scope, user?.id]);

  const fetchMarks = async () => {
    if (!classId || !subjectId || !scope) return;
    setLoading(true);
    const { data: studs } = await supabase.from('students').select('id').eq('class_id', classId);
    const ids = (studs || []).filter((s) => scope.studentIds === null || scope.studentIds.includes(s.id)).map((s) => s.id);
    if (ids.length === 0) { setMarks({}); setSubmission(null); setLoading(false); return; }

    let submissionQuery = (supabase as any)
      .from('mark_submissions')
      .select('*')
      .eq('class_id', classId)
      .eq('subject_id', subjectId)
      .eq('term', term)
      .eq('academic_year', year)
      .order('updated_at', { ascending: false })
      .limit(1);
    if (!isPrivileged && user?.id) submissionQuery = submissionQuery.eq('teacher_id', user.id);
    const { data: submissionRows } = await submissionQuery;
    const current = ((submissionRows as MarkSubmission[]) || [])[0] ?? null;
    setSubmission(current);

    const { data } = await supabase
      .from('marks')
      .select('id, student_id, cat_score, exam_score, remarks, teacher_id, submission_id')
      .in('student_id', ids)
      .eq('subject_id', subjectId)
      .eq('term', term)
      .eq('academic_year', year);
    const map: Record<string, MarkRow> = {};
    (data || []).forEach((m: any) => {
      if (!isPrivileged && user?.id && m.teacher_id !== user.id) return;
      map[m.student_id] = {
        id: m.id,
        student_id: m.student_id,
        cat_score: Number(m.cat_score),
        exam_score: Number(m.exam_score),
        remarks: m.remarks,
        teacher_id: m.teacher_id,
        submission_id: m.submission_id,
      };
    });
    setMarks(map);
    setLoading(false);
  };

  const updateMark = (studentId: string, field: 'cat_score' | 'exam_score' | 'remarks', value: any) => {
    setMarks((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { student_id: studentId, cat_score: 0, exam_score: 0, remarks: '' }),
        [field]: value,
      },
    }));
  };

  const saveAll = async () => {
    if (!user || !classId || !subjectId || !editable) return;
    const invalid = Object.values(marks).find(
      (m) => Number(m.cat_score) < 0 || Number(m.cat_score) > 40 || Number(m.exam_score) < 0 || Number(m.exam_score) > 60,
    );
    if (invalid) return toast.error('Invalid marks: CAT must be 0–40 and Exam must be 0–60');
    const rows = filteredStudents.map((s) => {
      const m = marks[s.id] || { student_id: s.id, cat_score: 0, exam_score: 0, remarks: '' };
      return {
        student_id: s.id,
        cat_score: Math.max(0, Math.min(40, Number(m.cat_score) || 0)),
        exam_score: Math.max(0, Math.min(60, Number(m.exam_score) || 0)),
        remarks: m.remarks || null,
      };
    });
    if (rows.length === 0) return toast.error('No students to save');

    setSaving(true);
    const { data, error } = await (supabase.rpc as any)('save_marks_submission', {
      _class_id: classId,
      _subject_id: subjectId,
      _term: term,
      _academic_year: year,
      _marks: rows,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success('Marks saved as Draft');
    if (data && !submission) {
      setSubmission((prev) => prev ?? ({ id: String(data), status: 'draft', teacher_id: user.id } as MarkSubmission));
    }
    await fetchMarks();
  };

  const submitForReview = async () => {
    if (!submission?.id || !canSubmit) return;
    setSubmitting(true);
    const { error } = await (supabase.rpc as any)('submit_marks_submission', { _submission_id: submission.id });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success('Marks submitted to the Director of Studies');
    await fetchMarks();
  };

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase();
    return students.filter((s) => `${s.first_name} ${s.last_name} ${s.student_id}`.toLowerCase().includes(q));
  }, [students, search]);

  return (
    <DashboardLayout>
      <div className="d-flex flex-column gap-4">
        <PageHeader
          eyebrow="Records"
          title="Marks Entry"
          description="Enter CAT (out of 40) + Exam (out of 60), save as draft, then submit to the Director of Studies for review."
        />

        <div className="card">
          <div className="card-header d-flex align-items-center justify-content-between py-3 border-bottom border-secondary-subtle">
            <h5 className="mb-0 fw-semibold text-main d-flex align-items-center gap-2"><ClipboardList className="text-success" /> Filters</h5>
            {status && <span className={`badge ${MARK_STATUS_BADGES[status]}`}>{MARK_STATUS_LABELS[status]}</span>}
          </div>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Class</label>
                <select className="form-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
                  <option value="">Select class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Subject</label>
                <select className="form-select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">Select subject</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Term</label>
                <select className="form-select" value={term} onChange={(e) => setTerm(e.target.value as any)}>
                  <option value="term1">Term 1</option>
                  <option value="term2">Term 2</option>
                  <option value="term3">Term 3</option>
                </select>
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <label className="form-label">Academic Year</label>
                <input className="form-control" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026" />
              </div>
            </div>
            {submission?.review_comments && status === 'rejected' && (
              <div className="alert alert-warning mt-3 mb-0">
                <strong>DOS correction comments:</strong> {submission.review_comments}
              </div>
            )}
            {status === 'pending_review' || status === 'resubmitted' ? (
              <div className="alert alert-info mt-3 mb-0">These marks are waiting for Director of Studies review and cannot be edited.</div>
            ) : null}
            {status === 'approved' || status === 'published' ? (
              <div className="alert alert-success mt-3 mb-0">These marks are {MARK_STATUS_LABELS[status].toLowerCase()} and locked for teachers.</div>
            ) : null}
          </div>
        </div>

        {classId && subjectId && (
          <div className="card">
            <div className="card-header d-flex align-items-center justify-content-between py-3 border-bottom border-secondary-subtle gap-2 flex-wrap">
              <h5 className="mb-0 fw-semibold text-main">Students — {TERM_LABELS[term]} {year}</h5>
              <div className="d-flex gap-2 align-items-center flex-wrap">
                <div className="input-group">
                  <span className="input-group-text bg-white border-secondary-subtle"><Search className="text-secondary" /></span>
                  <input type="search" className="form-control border-secondary-subtle" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student..." aria-label="Search student" />
                </div>
                {editable && (
                  <button type="button" className="btn btn-outline-success d-inline-flex align-items-center gap-1" onClick={saveAll} disabled={saving}>
                    {saving ? <><span className="spinner-border spinner-border-sm" /> Saving...</> : <><Save /> Save Draft</>}
                  </button>
                )}
                {canSubmit && (
                  <button type="button" className="btn btn-success d-inline-flex align-items-center gap-1" onClick={submitForReview} disabled={submitting}>
                    {submitting ? <><span className="spinner-border spinner-border-sm" /> Submitting...</> : <><Send /> Submit to DOS</>}
                  </button>
                )}
              </div>
            </div>
            <div className="card-body p-0">
              {loading ? (
                <div className="d-flex justify-content-center py-8">
                  <span className="spinner-border spinner-border-lg text-success" role="status" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="empty-state"><Loader2 className="empty-state-icon text-secondary" /><p className="text-secondary mb-0">No students in this class</p></div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr className="border-bottom border-secondary-subtle">
                        <th scope="col">Student</th>
                        <th scope="col">ID</th>
                        <th scope="col" className="text-center">CAT (/40)</th>
                        <th scope="col" className="text-center">Exam (/60)</th>
                        <th scope="col" className="text-end">Total</th>
                        <th scope="col">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((s) => {
                        const m = marks[s.id] || { student_id: s.id, cat_score: 0, exam_score: 0, remarks: '' };
                        const rowLocked = !editable || (!!m.teacher_id && !isPrivileged && m.teacher_id !== user?.id);
                        const total = Number(m.cat_score || 0) + Number(m.exam_score || 0);
                        return (
                          <tr key={s.id} className="border-bottom border-secondary-subtle">
                            <td className="fw-medium text-main">{s.first_name} {s.last_name}</td>
                            <td className="text-muted bd-fs-sm">{s.student_id}</td>
                            <td className="text-center">
                              <input type="number" className="form-control w-auto mx-auto" style={{ maxWidth: '6rem' }} min={0} max={40} step={0.5} value={m.cat_score} disabled={rowLocked}
                                onChange={(e) => updateMark(s.id, 'cat_score', Math.max(0, Math.min(40, Number(e.target.value) || 0)))} />
                            </td>
                            <td className="text-center">
                              <input type="number" className="form-control w-auto mx-auto" style={{ maxWidth: '6rem' }} min={0} max={60} step={0.5} value={m.exam_score} disabled={rowLocked}
                                onChange={(e) => updateMark(s.id, 'exam_score', Math.max(0, Math.min(60, Number(e.target.value) || 0)))} />
                            </td>
                            <td className="text-end fw-semibold"><span className={total >= 50 ? 'text-success' : total > 0 ? 'text-warning' : 'text-muted'}>{total.toFixed(1)}</span></td>
                            <td>
                              <input className="form-control w-100" value={m.remarks || ''} disabled={rowLocked} onChange={(e) => updateMark(s.id, 'remarks', e.target.value)} placeholder="Optional" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
