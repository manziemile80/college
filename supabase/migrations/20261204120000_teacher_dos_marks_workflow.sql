-- Separate classroom teaching from Director of Studies (DOS) administration.
-- Non-destructive: existing users, roles and marks are retained. Existing marks
-- are migrated to Published submissions so current official results stay visible.

-- =============================================================================
-- 1. Canonical permissions and hard teacher boundary
-- =============================================================================
INSERT INTO public.permissions (key, module, description) VALUES
  ('marks.submit',              'marks',    'Submit completed marks to DOS'),
  ('marks.approve',             'marks',    'Approve submitted marks'),
  ('marks.reject',              'marks',    'Reject and return submitted marks'),
  ('results.publish',           'results',  'Publish official examination results'),
  ('academic.reports.approve',  'reports',  'Approve annual academic reports'),
  ('academic.terms.manage',     'academic', 'Manage academic terms'),
  ('academic.years.manage',     'academic', 'Manage academic years'),
  ('academic.promotion.manage', 'academic', 'Manage student promotions'),
  ('academic.grading.manage',   'academic', 'Manage academic grading policies'),
  ('teacher.assign',            'academic', 'Assign teachers to classes and subjects')
ON CONFLICT (key) DO UPDATE SET module = EXCLUDED.module, description = EXCLUDED.description;

INSERT INTO public.role_permissions (role, permission_key)
SELECT 'admin'::public.app_role, p.key FROM public.permissions p
ON CONFLICT (role, permission_key) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_key) VALUES
  ('teacher', 'marks.submit'),
  ('dos', 'marks.approve'),
  ('dos', 'marks.reject'),
  ('dos', 'results.publish'),
  ('dos', 'academic.reports.approve'),
  ('dos', 'academic.terms.manage'),
  ('dos', 'academic.years.manage'),
  ('dos', 'academic.promotion.manage'),
  ('dos', 'academic.grading.manage'),
  ('dos', 'teacher.assign')
ON CONFLICT (role, permission_key) DO NOTHING;

-- Remove administrative/review rights accidentally granted by earlier seeds.
DELETE FROM public.role_permissions
WHERE role = 'teacher'::public.app_role
  AND permission_key IN (
    'marks.review', 'marks.approve', 'marks.reject', 'marks.publish',
    'results.publish', 'academic.terms.manage', 'academic.years.manage',
    'academic.promotion.manage', 'academic.grading.manage', 'classes.manage',
    'courses.manage', 'subjects.manage', 'teacher.assign',
    'academic.reports.approve', 'academic.calendar.manage', 'exam.schedule.manage'
  );

-- The boundary also applies to future permission-editor changes and direct SQL
-- writes made as authenticated staff. Explicit admin/DOS roles are unaffected.
CREATE OR REPLACE FUNCTION public.enforce_teacher_permission_boundary()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
BEGIN
  IF NEW.role = 'teacher'::public.app_role AND NEW.permission_key IN (
    'marks.review', 'marks.approve', 'marks.reject', 'marks.publish',
    'results.publish', 'academic.terms.manage', 'academic.years.manage',
    'academic.promotion.manage', 'academic.grading.manage', 'classes.manage',
    'courses.manage', 'subjects.manage', 'teacher.assign',
    'academic.reports.approve', 'academic.calendar.manage', 'exam.schedule.manage'
  ) THEN
    RAISE EXCEPTION 'teacher role cannot be granted DOS administrative permission: %', NEW.permission_key;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS role_permissions_teacher_boundary ON public.role_permissions;
CREATE TRIGGER role_permissions_teacher_boundary
  BEFORE INSERT OR UPDATE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_teacher_permission_boundary();
REVOKE ALL ON FUNCTION public.enforce_teacher_permission_boundary() FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- 2. Submission schema and legacy-data preservation
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.mark_submissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id        uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id      uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  term            public.school_term NOT NULL,
  academic_year   text NOT NULL,
  teacher_id      uuid NOT NULL,
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'pending_review', 'rejected', 'resubmitted', 'approved', 'published')),
  review_comments text,
  submitted_at    timestamptz,
  reviewed_by     uuid,
  reviewed_at     timestamptz,
  published_by    uuid,
  published_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, subject_id, term, academic_year, teacher_id)
);

CREATE INDEX IF NOT EXISTS idx_mark_submissions_teacher
  ON public.mark_submissions(teacher_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_mark_submissions_review
  ON public.mark_submissions(status, submitted_at);
CREATE INDEX IF NOT EXISTS idx_mark_submissions_scope
  ON public.mark_submissions(class_id, subject_id, term, academic_year);

ALTER TABLE public.mark_submissions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.mark_submissions TO authenticated;
GRANT ALL ON public.mark_submissions TO service_role;

DROP TRIGGER IF EXISTS update_mark_submissions_updated_at ON public.mark_submissions;
CREATE TRIGGER update_mark_submissions_updated_at
  BEFORE UPDATE ON public.mark_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.marks ADD COLUMN IF NOT EXISTS submission_id uuid;
DO $fk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'marks_submission_id_fkey'
      AND conrelid = 'public.marks'::regclass
  ) THEN
    ALTER TABLE public.marks
      ADD CONSTRAINT marks_submission_id_fkey
      FOREIGN KEY (submission_id) REFERENCES public.mark_submissions(id) ON DELETE SET NULL;
  END IF;
END
$fk$;
CREATE INDEX IF NOT EXISTS idx_marks_submission ON public.marks(submission_id);

-- Treat pre-workflow rows as already official. This preserves existing student
-- and parent result visibility without deleting or changing any score.
INSERT INTO public.mark_submissions (
  class_id, subject_id, term, academic_year, teacher_id, status,
  submitted_at, reviewed_at, published_at, review_comments, created_at, updated_at
)
SELECT
  s.class_id, m.subject_id, m.term, m.academic_year, m.teacher_id, 'published',
  MIN(m.created_at), MAX(m.updated_at), MAX(m.updated_at),
  'Existing official marks preserved during workflow migration.',
  MIN(m.created_at), MAX(m.updated_at)
FROM public.marks m
JOIN public.students s ON s.id = m.student_id
WHERE m.submission_id IS NULL AND s.class_id IS NOT NULL
GROUP BY s.class_id, m.subject_id, m.term, m.academic_year, m.teacher_id
ON CONFLICT (class_id, subject_id, term, academic_year, teacher_id) DO NOTHING;

UPDATE public.marks m
SET submission_id = ms.id
FROM public.students s, public.mark_submissions ms
WHERE m.student_id = s.id
  AND m.submission_id IS NULL
  AND s.class_id = ms.class_id
  AND m.subject_id = ms.subject_id
  AND m.term = ms.term
  AND m.academic_year = ms.academic_year
  AND m.teacher_id = ms.teacher_id
  AND ms.status = 'published';

-- Helpers are used by RLS without recursively applying mark_submissions RLS.
CREATE OR REPLACE FUNCTION public.mark_submission_is_published(_submission_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT _submission_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.mark_submissions ms
    WHERE ms.id = _submission_id AND ms.status = 'published'
  )
$fn$;

CREATE OR REPLACE FUNCTION public.mark_submission_teacher_can_edit(
  _submission_id uuid,
  _teacher_id uuid
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT _submission_id IS NULL OR EXISTS (
    SELECT 1 FROM public.mark_submissions ms
    WHERE ms.id = _submission_id
      AND ms.teacher_id = _teacher_id
      AND ms.status IN ('draft', 'rejected')
  )
$fn$;

CREATE OR REPLACE FUNCTION public.teacher_can_enter_mark(
  _user_id uuid,
  _student_id uuid,
  _subject_id uuid,
  _academic_year text
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.students s
    JOIN public.class_subjects cs
      ON cs.subject_id = _subject_id
     AND cs.teacher_id = _user_id
     AND cs.academic_year = _academic_year
    WHERE s.id = _student_id
      AND (
        s.class_id = cs.class_id
        OR EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.student_id = s.id
            AND e.class_id = cs.class_id
            AND e.status = 'active'
        )
      )
  )
$fn$;

REVOKE ALL ON FUNCTION public.mark_submission_is_published(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_submission_teacher_can_edit(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.teacher_can_enter_mark(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_submission_is_published(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_submission_teacher_can_edit(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.teacher_can_enter_mark(uuid, uuid, uuid, text) TO authenticated;

-- =============================================================================
-- 3. Atomic teacher save/submit RPCs
-- =============================================================================
CREATE OR REPLACE FUNCTION public.save_marks_submission(
  _class_id uuid,
  _subject_id uuid,
  _term public.school_term,
  _academic_year text,
  _marks jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  v_submission public.mark_submissions%ROWTYPE;
  v_entry jsonb;
  v_student uuid;
  v_existing public.marks%ROWTYPE;
  v_cat numeric;
  v_exam numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(), 'marks.enter') THEN
    RAISE EXCEPTION 'forbidden: marks.enter is required';
  END IF;
  IF _class_id IS NULL OR _subject_id IS NULL OR _term IS NULL
     OR length(trim(COALESCE(_academic_year, ''))) = 0 THEN
    RAISE EXCEPTION 'class, subject, term and academic year are required';
  END IF;
  IF _marks IS NULL OR jsonb_typeof(_marks) <> 'array' OR jsonb_array_length(_marks) = 0 THEN
    RAISE EXCEPTION 'at least one student mark is required';
  END IF;

  -- Teachers must hold the exact class/subject/year assignment. Administrators
  -- may enter marks as the authorised system administration override.
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    IF NOT public.has_role(auth.uid(), 'teacher') OR NOT EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.class_id = _class_id
        AND cs.subject_id = _subject_id
        AND cs.teacher_id = auth.uid()
        AND cs.academic_year = _academic_year
    ) THEN
      RAISE EXCEPTION 'you are not assigned to this class, subject and academic year';
    END IF;
  END IF;

  SELECT * INTO v_submission
  FROM public.mark_submissions ms
  WHERE ms.class_id = _class_id
    AND ms.subject_id = _subject_id
    AND ms.term = _term
    AND ms.academic_year = _academic_year
    AND ms.teacher_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.mark_submissions (
      class_id, subject_id, term, academic_year, teacher_id, status
    ) VALUES (
      _class_id, _subject_id, _term, _academic_year, auth.uid(), 'draft'
    ) RETURNING * INTO v_submission;
  ELSIF v_submission.status NOT IN ('draft', 'rejected') THEN
    RAISE EXCEPTION 'marks are locked while under review or after approval';
  END IF;

  FOR v_entry IN SELECT value FROM jsonb_array_elements(_marks)
  LOOP
    v_student := (v_entry ->> 'student_id')::uuid;
    v_cat := (v_entry ->> 'cat_score')::numeric;
    v_exam := (v_entry ->> 'exam_score')::numeric;

    IF v_cat IS NULL OR v_cat < 0 OR v_cat > 40
       OR v_exam IS NULL OR v_exam < 0 OR v_exam > 60 THEN
      RAISE EXCEPTION 'invalid marks: CAT must be 0-40 and Exam must be 0-60';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = v_student
        AND (
          s.class_id = _class_id
          OR EXISTS (
            SELECT 1 FROM public.enrollments e
            WHERE e.student_id = s.id
              AND e.class_id = _class_id
              AND e.status = 'active'
          )
        )
    ) THEN
      RAISE EXCEPTION 'student % is not enrolled in the selected class', v_student;
    END IF;

    SELECT * INTO v_existing
    FROM public.marks m
    WHERE m.student_id = v_student
      AND m.subject_id = _subject_id
      AND m.term = _term
      AND m.academic_year = _academic_year
    FOR UPDATE;

    IF FOUND AND v_existing.teacher_id <> auth.uid()
       AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'marks recorded by another teacher cannot be overwritten';
    END IF;
    IF FOUND AND v_existing.submission_id IS NOT NULL
       AND v_existing.submission_id <> v_submission.id THEN
      RAISE EXCEPTION 'this mark belongs to another submission';
    END IF;

    INSERT INTO public.marks (
      student_id, subject_id, teacher_id, term, academic_year,
      cat_score, exam_score, remarks, submission_id
    ) VALUES (
      v_student, _subject_id, auth.uid(), _term, _academic_year,
      v_cat, v_exam, NULLIF(trim(COALESCE(v_entry ->> 'remarks', '')), ''), v_submission.id
    )
    ON CONFLICT (student_id, subject_id, term, academic_year) DO UPDATE SET
      cat_score = EXCLUDED.cat_score,
      exam_score = EXCLUDED.exam_score,
      remarks = EXCLUDED.remarks,
      teacher_id = EXCLUDED.teacher_id,
      submission_id = EXCLUDED.submission_id,
      updated_at = now();
  END LOOP;

  PERFORM public.log_audit(
    'marks_draft_saved', 'mark_submissions', v_submission.id,
    jsonb_build_object('mark_count', jsonb_array_length(_marks), 'status', v_submission.status)
  );
  RETURN v_submission.id;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.submit_marks_submission(_submission_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  v_submission public.mark_submissions%ROWTYPE;
  v_next text;
  v_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(), 'marks.submit') THEN
    RAISE EXCEPTION 'forbidden: marks.submit is required';
  END IF;

  SELECT * INTO v_submission FROM public.mark_submissions ms
  WHERE ms.id = _submission_id AND ms.teacher_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'submission not found or not owned by this teacher';
  END IF;

  v_next := CASE v_submission.status
    WHEN 'draft' THEN 'pending_review'
    WHEN 'rejected' THEN 'resubmitted'
    ELSE NULL
  END;
  IF v_next IS NULL THEN
    RAISE EXCEPTION 'only Draft or Rejected marks can be submitted';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.marks m WHERE m.submission_id = _submission_id;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'save at least one mark before submitting';
  END IF;

  UPDATE public.mark_submissions
  SET status = v_next, submitted_at = now(), updated_at = now()
  WHERE id = _submission_id;

  PERFORM public.notify_role(
    'dos',
    CASE WHEN v_next = 'resubmitted' THEN 'Corrected marks resubmitted' ELSE 'Marks awaiting review' END,
    'A teacher has submitted marks for academic review.',
    'marks', 'mark_submission', _submission_id
  );
  PERFORM public.log_audit(
    CASE WHEN v_next = 'resubmitted' THEN 'marks_resubmitted' ELSE 'marks_submitted' END,
    'mark_submissions', _submission_id,
    jsonb_build_object('status', v_next, 'mark_count', v_count)
  );
  RETURN v_next;
END;
$fn$;

-- =============================================================================
-- 4. DOS review and official publication RPCs
-- =============================================================================
CREATE OR REPLACE FUNCTION public.review_marks_submission(
  _submission_id uuid,
  _decision text,
  _comments text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  v_submission public.mark_submissions%ROWTYPE;
  v_status text;
  v_permission text;
BEGIN
  IF _decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'decision must be approve or reject';
  END IF;
  v_permission := CASE WHEN _decision = 'approve' THEN 'marks.approve' ELSE 'marks.reject' END;
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(), v_permission)
     OR NOT (public.has_role(auth.uid(), 'dos') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'forbidden: DOS review permission is required';
  END IF;

  SELECT * INTO v_submission FROM public.mark_submissions ms
  WHERE ms.id = _submission_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'submission not found'; END IF;
  IF v_submission.status NOT IN ('pending_review', 'resubmitted') THEN
    RAISE EXCEPTION 'only Pending Review or Resubmitted marks can be reviewed';
  END IF;
  IF _decision = 'reject' AND length(trim(COALESCE(_comments, ''))) = 0 THEN
    RAISE EXCEPTION 'a rejection reason or correction comments are required';
  END IF;

  v_status := CASE WHEN _decision = 'approve' THEN 'approved' ELSE 'rejected' END;
  UPDATE public.mark_submissions
  SET status = v_status,
      review_comments = NULLIF(trim(COALESCE(_comments, '')), ''),
      reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = _submission_id;

  PERFORM public.notify_user(
    v_submission.teacher_id,
    CASE WHEN v_status = 'approved' THEN 'Marks approved' ELSE 'Marks returned for correction' END,
    COALESCE(NULLIF(trim(COALESCE(_comments, '')), ''), 'Your marks submission is now ' || v_status || '.'),
    'marks', 'mark_submission', _submission_id
  );
  PERFORM public.log_audit(
    CASE WHEN v_status = 'approved' THEN 'marks_approved' ELSE 'marks_rejected' END,
    'mark_submissions', _submission_id,
    jsonb_build_object('status', v_status, 'comments', _comments)
  );
  RETURN v_status;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.publish_marks_submission(_submission_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  v_submission public.mark_submissions%ROWTYPE;
  v_student uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_permission(auth.uid(), 'results.publish')
     OR NOT (public.has_role(auth.uid(), 'dos') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'forbidden: official result publication requires DOS or administration';
  END IF;

  SELECT * INTO v_submission FROM public.mark_submissions ms
  WHERE ms.id = _submission_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'submission not found'; END IF;
  IF v_submission.status <> 'approved' THEN
    RAISE EXCEPTION 'only Approved marks can be published';
  END IF;

  UPDATE public.mark_submissions
  SET status = 'published', published_by = auth.uid(), published_at = now(), updated_at = now()
  WHERE id = _submission_id;

  -- Draft and reviewed marks never generate student/parent result notifications.
  FOR v_student IN SELECT m.student_id FROM public.marks m WHERE m.submission_id = _submission_id
  LOOP
    PERFORM public.notify_student_and_parents(
      v_student, 'Official results published',
      'New official examination results are now available.',
      'marks', 'mark_submission', _submission_id
    );
  END LOOP;

  PERFORM public.notify_user(
    v_submission.teacher_id, 'Results published',
    'Your approved marks are now official published results.',
    'marks', 'mark_submission', _submission_id
  );
  PERFORM public.log_audit(
    'results_published', 'mark_submissions', _submission_id,
    jsonb_build_object('status', 'published')
  );
  RETURN 'published';
END;
$fn$;

REVOKE ALL ON FUNCTION public.save_marks_submission(uuid, uuid, public.school_term, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_marks_submission(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_marks_submission(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_marks_submission(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_marks_submission(uuid, uuid, public.school_term, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_marks_submission(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_marks_submission(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_marks_submission(uuid) TO authenticated;

-- =============================================================================
-- 5. RLS: read scope, workflow locks and official-result visibility
-- =============================================================================
DROP POLICY IF EXISTS "Teachers view own mark submissions" ON public.mark_submissions;
DROP POLICY IF EXISTS "DOS views mark submissions" ON public.mark_submissions;
DROP POLICY IF EXISTS "Admins view mark submissions" ON public.mark_submissions;
CREATE POLICY "Teachers view own mark submissions" ON public.mark_submissions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'teacher') AND teacher_id = auth.uid());
CREATE POLICY "DOS views mark submissions" ON public.mark_submissions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'dos') AND public.has_permission(auth.uid(), 'marks.review'));
CREATE POLICY "Admins view mark submissions" ON public.mark_submissions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
-- No direct INSERT/UPDATE/DELETE policies: only the checked RPCs change workflow state.

DROP POLICY IF EXISTS "Teachers view all marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers insert marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers update marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers delete marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers update own marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers delete own marks" ON public.marks;
DROP POLICY IF EXISTS "Teachers view assigned marks" ON public.marks;
DROP POLICY IF EXISTS "Admins manage all marks" ON public.marks;
DROP POLICY IF EXISTS "Parents view their children marks" ON public.marks;
DROP POLICY IF EXISTS "Viewers can view marks" ON public.marks;
DROP POLICY IF EXISTS "Students view own marks" ON public.marks;
DROP POLICY IF EXISTS "DOS views marks" ON public.marks;
DROP POLICY IF EXISTS "DOS manages marks" ON public.marks;
DROP POLICY IF EXISTS "DOS reviews marks" ON public.marks;

CREATE POLICY "Admins manage all marks" ON public.marks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "DOS views marks" ON public.marks
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'dos') AND public.has_permission(auth.uid(), 'marks.review'));
CREATE POLICY "Teachers view assigned marks" ON public.marks
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'teacher')
    AND (teacher_id = auth.uid() OR public.is_teacher_of_student(auth.uid(), student_id))
  );
CREATE POLICY "Teachers insert marks" ON public.marks
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'teacher')
    AND public.has_permission(auth.uid(), 'marks.enter')
    AND teacher_id = auth.uid()
    AND public.teacher_can_enter_mark(auth.uid(), student_id, subject_id, academic_year)
    AND public.mark_submission_teacher_can_edit(submission_id, auth.uid())
  );
CREATE POLICY "Teachers update own marks" ON public.marks
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'teacher')
    AND teacher_id = auth.uid()
    AND public.mark_submission_teacher_can_edit(submission_id, auth.uid())
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'teacher')
    AND public.has_permission(auth.uid(), 'marks.enter')
    AND teacher_id = auth.uid()
    AND public.teacher_can_enter_mark(auth.uid(), student_id, subject_id, academic_year)
    AND public.mark_submission_teacher_can_edit(submission_id, auth.uid())
  );
CREATE POLICY "Teachers delete own marks" ON public.marks
  FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'teacher')
    AND teacher_id = auth.uid()
    AND public.mark_submission_teacher_can_edit(submission_id, auth.uid())
  );
CREATE POLICY "Parents view their children marks" ON public.marks
  FOR SELECT TO authenticated
  USING (
    student_id IN (SELECT public.get_parent_student_ids(auth.uid()))
    AND public.mark_submission_is_published(submission_id)
  );
CREATE POLICY "Students view own marks" ON public.marks
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.students s WHERE s.id = marks.student_id AND s.user_id = auth.uid())
    AND public.mark_submission_is_published(submission_id)
  );
CREATE POLICY "Viewers can view marks" ON public.marks
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'viewer') AND public.mark_submission_is_published(submission_id));

-- Teachers may view assigned students, not alter registry/class placement. This
-- also prevents a direct client-side promotion or class-management bypass.
DROP POLICY IF EXISTS "Teachers update assigned students" ON public.students;
DROP POLICY IF EXISTS "Teachers can update students" ON public.students;

-- Course creation/editing belongs to DOS/admin. Teachers still prepare lessons,
-- materials, assignments and quizzes in their assigned teaching context.
DROP POLICY IF EXISTS "Teachers manage own courses" ON public.courses;
DROP POLICY IF EXISTS "View published courses" ON public.courses;
CREATE POLICY "View published courses" ON public.courses
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.is_dos(auth.uid())
    OR (
      public.has_role(auth.uid(), 'teacher')
      AND (
        teacher_id = auth.uid()
        OR (class_id IS NOT NULL AND public.is_teacher_of_class(auth.uid(), class_id))
        OR (subject_id IS NOT NULL AND public.is_teacher_of_subject(auth.uid(), subject_id))
      )
    )
    OR (
      NOT public.has_role(auth.uid(), 'teacher')
      AND (is_published OR (class_id IS NOT NULL AND class_id IN (SELECT public.get_current_user_class_ids())))
    )
  );

-- Registration-number lookups are security-definer, so apply the same official
-- result and teacher-assignment rules explicitly rather than bypassing RLS.
CREATE OR REPLACE FUNCTION public.get_marks_by_reg_number(_reg text)
RETURNS TABLE (
  student_name text, class_name text, subject text, term public.school_term,
  academic_year text, cat_score numeric, exam_score numeric, total numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
DECLARE
  v_privileged boolean := public.has_role(auth.uid(), 'admin') OR public.is_dos(auth.uid());
  v_teacher boolean := public.has_role(auth.uid(), 'teacher');
BEGIN
  IF auth.uid() IS NULL OR NOT (
    v_privileged OR v_teacher
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE lower(trim(s.student_id)) = lower(trim(COALESCE(_reg, '')))
        AND s.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE lower(trim(s.student_id)) = lower(trim(COALESCE(_reg, '')))
        AND public.is_linked_parent(auth.uid(), s.id)
    )
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT
    s.first_name || ' ' || s.last_name,
    c.name,
    sub.name,
    m.term,
    m.academic_year,
    m.cat_score,
    m.exam_score,
    m.cat_score + m.exam_score
  FROM public.students s
  LEFT JOIN public.classes c ON c.id = s.class_id
  JOIN public.marks m ON m.student_id = s.id
  JOIN public.subjects sub ON sub.id = m.subject_id
  WHERE lower(trim(s.student_id)) = lower(trim(COALESCE(_reg, '')))
    AND length(trim(COALESCE(_reg, ''))) > 0
    AND (
      v_privileged
      OR (v_teacher AND public.is_teacher_of_student(auth.uid(), s.id)
          AND public.is_teacher_of_subject(auth.uid(), m.subject_id))
      OR ((NOT v_teacher) AND public.mark_submission_is_published(m.submission_id))
    )
  ORDER BY m.academic_year DESC, m.term, sub.name;
END;
$fn$;
REVOKE ALL ON FUNCTION public.get_marks_by_reg_number(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_marks_by_reg_number(text) TO authenticated;

-- The old insert trigger leaked draft marks to families. Publication RPC above
-- is now the only source of official marks notifications.
DROP TRIGGER IF EXISTS notify_new_marks ON public.marks;

NOTIFY pgrst, 'reload schema';
