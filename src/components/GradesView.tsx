import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Course, GradeRecord, LetterGrade, Student } from '../types.ts';
import {
  LETTER_GRADES,
  letterToGradePoints,
  scoreToLetterGrade,
  TERMS,
} from '../utils/academic.ts';
import { validateGradeInput, type ValidationErrors } from '../utils/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface GradesViewProps {
  grades: GradeRecord[];
  students: Student[];
  courses: Course[];
  openNewSignal: number;
  onCreateGrade: (payload: {
    studentId: string;
    courseId: string;
    term: string;
    numericScore: number;
    letterGrade: LetterGrade;
    gradePoints: number;
  }) => Promise<void>;
  onUpdateGrade: (
    id: string,
    payload: {
      term: string;
      numericScore: number;
      letterGrade: LetterGrade;
      gradePoints: number;
    }
  ) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
}

export function GradesView({
  grades,
  students,
  courses,
  openNewSignal,
  onCreateGrade,
  onUpdateGrade,
  onDeleteGrade,
}: GradesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [termFilter, setTermFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GradeRecord | null>(null);
  const [studentId, setStudentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [term, setTerm] = useState(TERMS[0]);
  const [numericScore, setNumericScore] = useState(86);
  const [letterOverride, setLetterOverride] = useState<LetterGrade>('A+');
  const [errors, setErrors] = useState<ValidationErrors<'studentId' | 'courseId' | 'term' | 'numericScore' | 'letterGrade'>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (openNewSignal > 0) openCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewSignal]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grades.filter((g) => {
      if (termFilter !== 'all' && g.term !== termFilter) return false;
      if (!q) return true;
      return `${g.studentName} ${g.studentCode} ${g.courseCode} ${g.courseTitle} ${g.letterGrade}`
        .toLowerCase()
        .includes(q);
    });
  }, [grades, searchQuery, termFilter]);

  function openCreate() {
    setEditing(null);
    setStudentId(students[0]?.id ?? '');
    setCourseId(courses[0]?.id ?? '');
    setTerm(TERMS[0]);
    setNumericScore(86);
    setLetterOverride(scoreToLetterGrade(86));
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  function openEdit(grade: GradeRecord) {
    setEditing(grade);
    setStudentId(grade.studentId);
    setCourseId(grade.courseId);
    setTerm(grade.term);
    setNumericScore(grade.numericScore);
    setLetterOverride(grade.letterGrade);
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  function handleScoreChange(val: number) {
    setNumericScore(val);
    if (Number.isFinite(val) && val >= 0 && val <= 100) {
      setLetterOverride(scoreToLetterGrade(val));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateGradeInput({
      studentId,
      courseId,
      term,
      numericScore,
      letterGrade: letterOverride,
    });
    setErrors(validation.errors);
    if (!validation.valid) return;

    const gradePoints = letterToGradePoints(letterOverride);
    setSaving(true);
    setSubmitError(null);
    try {
      if (editing) {
        await onUpdateGrade(editing.id, {
          term,
          numericScore: Math.round(numericScore * 10) / 10,
          letterGrade: letterOverride,
          gradePoints,
        });
      } else {
        await onCreateGrade({
          studentId,
          courseId,
          term,
          numericScore: Math.round(numericScore * 10) / 10,
          letterGrade: letterOverride,
          gradePoints,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save grade.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteGrade(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const canCreate = students.length > 0 && courses.length > 0;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E5EB] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="grade-search" className="sr-only">
              Search grades
            </label>
            <input
              id="grade-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, course, or grade..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
            />
          </div>

          <label htmlFor="term-filter" className="sr-only">
            Filter by term
          </label>
          <select
            id="term-filter"
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
          >
            <option value="all">All terms</option>
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs font-mono tabular-nums text-[#64748B]">
          {filtered.length} entries
        </span>
      </div>

      <div className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-medium text-[#0F172A] mb-1">No grade records yet</p>
            <p className="text-sm text-[#64748B] mb-5">
              {canCreate
                ? 'Record a course grade to automatically recalculate weighted student CGPAs.'
                : 'Add at least one student and one course before entering grades.'}
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Record Grade
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E5EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">Student</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3">Term</th>
                  <th className="py-3 px-3 text-right">Credits</th>
                  <th className="py-3 px-3 text-right">Score</th>
                  <th className="py-3 px-3 text-right">Letter</th>
                  <th className="py-3 px-3 text-right">Points</th>
                  <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-sm">
                {filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pl-6 pr-3">
                      <p className="font-medium text-[#0F172A]">{g.studentName}</p>
                      <p className="font-mono text-xs text-[#64748B]">{g.studentCode}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#0F172A]">{g.courseTitle}</p>
                      <p className="font-mono text-xs text-[#64748B]">{g.courseCode}</p>
                    </td>
                    <td className="py-3 px-3 text-[#475569] whitespace-nowrap">{g.term}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                      {g.credits}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A]">
                      {g.numericScore.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-[#16324F]">
                      {g.letterGrade}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                      {g.gradePoints.toFixed(2)}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          aria-label={`Edit grade for ${g.studentName} in ${g.courseCode}`}
                          className="p-1.5 text-[#64748B] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(g)}
                          aria-label={`Delete grade for ${g.studentName} in ${g.courseCode}`}
                          className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="grade-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between">
              <h2 id="grade-modal-title" className="text-base font-semibold text-[#0F172A]">
                {editing ? 'Edit Grade Entry' : 'Record Course Grade'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close grade form"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
              {submitError && (
                <div role="alert" className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                  {submitError}
                </div>
              )}
              {!canCreate && !editing ? (
                <p className="text-sm text-[#475569]">
                  Add at least one student and one course before entering grades.
                </p>
              ) : (
                <>
                  <div>
                    <label htmlFor="g-student" className="block text-xs font-medium text-[#334155] mb-1">
                      Student *
                    </label>
                    <select
                      id="g-student"
                      value={studentId}
                      disabled={Boolean(editing)}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md disabled:bg-[#F8FAFC]"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.studentCode} — {s.firstName} {s.lastName}
                        </option>
                      ))}
                    </select>
                    {errors.studentId && (
                      <p className="text-xs text-[#B91C1C] mt-1">{errors.studentId}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="g-course" className="block text-xs font-medium text-[#334155] mb-1">
                      Course *
                    </label>
                    <select
                      id="g-course"
                      value={courseId}
                      disabled={Boolean(editing)}
                      onChange={(e) => setCourseId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md disabled:bg-[#F8FAFC]"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.courseCode} — {c.title} ({c.credits} cr)
                        </option>
                      ))}
                    </select>
                    {errors.courseId && (
                      <p className="text-xs text-[#B91C1C] mt-1">{errors.courseId}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="g-term" className="block text-xs font-medium text-[#334155] mb-1">
                        Term *
                      </label>
                      <select
                        id="g-term"
                        value={term}
                        onChange={(e) => setTerm(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                      >
                        {TERMS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="g-score" className="block text-xs font-medium text-[#334155] mb-1">
                        Score (0–100) *
                      </label>
                      <input
                        id="g-score"
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={numericScore}
                        onChange={(e) => handleScoreChange(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md"
                      />
                      {errors.numericScore && (
                        <p className="text-xs text-[#B91C1C] mt-1">{errors.numericScore}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="g-letter" className="block text-xs font-medium text-[#334155] mb-1">
                        Letter Grade *
                      </label>
                      <select
                        id="g-letter"
                        value={letterOverride}
                        onChange={(e) => setLetterOverride(e.target.value as LetterGrade)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] rounded-md"
                      >
                        {LETTER_GRADES.map((lg) => (
                          <option key={lg} value={lg}>
                            {lg} ({letterToGradePoints(lg).toFixed(1)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="pt-4 border-t border-[#EDF0F4] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                {(canCreate || editing) && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Grade'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete grade record?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.letterGrade} for ${deleteTarget.studentName} in ${deleteTarget.courseCode}? Student CGPA will be recalculated.`
            : ''
        }
        confirmLabel="Delete Grade"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
