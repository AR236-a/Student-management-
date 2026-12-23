import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Course, CourseInput, CourseStatus, GradeRecord } from '../types.ts';
import { DEPARTMENTS, getStatusLabel, TERMS } from '../utils/academic.ts';
import {
  COURSE_STATUSES,
  normalizeCourseInput,
  validateCourseInput,
  type ValidationErrors,
} from '../utils/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface CoursesViewProps {
  courses: Course[];
  grades: GradeRecord[];
  openNewSignal: number;
  onCreateCourse: (input: CourseInput) => Promise<void>;
  onUpdateCourse: (id: string, input: CourseInput) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
}

function emptyCourseForm(): CourseInput {
  return {
    courseCode: '',
    title: '',
    department: DEPARTMENTS[0],
    instructor: '',
    credits: 3,
    capacity: 30,
    term: TERMS[0],
    schedule: '',
    status: 'open',
  };
}

export function CoursesView({
  courses,
  grades,
  openNewSignal,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
}: CoursesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CourseStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [form, setForm] = useState<CourseInput>(emptyCourseForm);
  const [errors, setErrors] = useState<ValidationErrors<keyof CourseInput>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (openNewSignal > 0) openCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewSignal]);

  const gradedSeatCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of grades) {
      map.set(g.courseId, (map.get(g.courseId) ?? 0) + 1);
    }
    return map;
  }, [grades]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        return `${c.courseCode} ${c.title} ${c.department} ${c.instructor} ${c.term}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  }, [courses, searchQuery, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyCourseForm());
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  function openEdit(course: Course) {
    setEditing(course);
    setForm({
      courseCode: course.courseCode,
      title: course.title,
      department: course.department,
      instructor: course.instructor,
      credits: course.credits,
      capacity: course.capacity,
      term: course.term,
      schedule: course.schedule,
      status: course.status,
    });
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateCourseInput(form);
    setErrors(validation.errors);
    if (!validation.valid) return;

    const normalized = normalizeCourseInput(form);
    setSaving(true);
    setSubmitError(null);
    try {
      if (editing) {
        await onUpdateCourse(editing.id, normalized);
      } else {
        await onCreateCourse(normalized);
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteCourse(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E5EB] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="course-search" className="sr-only">
              Search courses
            </label>
            <input
              id="course-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code, title, instructor..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2F5F9] rounded-md">
            {(['all', ...COURSE_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#16324F] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {st === 'all' ? 'All' : getStatusLabel(st)}
              </button>
            ))}
          </div>
        </div>

        <span className="text-xs font-mono tabular-nums text-[#64748B]">
          {filtered.length} courses
        </span>
      </div>

      <div className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-medium text-[#0F172A] mb-1">No courses found</p>
            <p className="text-sm text-[#64748B] mb-5">
              Add a course offering to start recording grades and daily attendance.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Course
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E5EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">Code</th>
                  <th className="py-3 px-3">Course · Department</th>
                  <th className="py-3 px-3">Instructor</th>
                  <th className="py-3 px-3">Term · Schedule</th>
                  <th className="py-3 px-3 text-right">Credits</th>
                  <th className="py-3 px-3 text-right">Seats</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-sm">
                {filtered.map((c) => {
                  const graded = gradedSeatCounts.get(c.id) ?? 0;
                  return (
                    <tr key={c.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pl-6 pr-3 font-mono text-xs font-medium text-[#16324F] whitespace-nowrap">
                        {c.courseCode}
                      </td>
                      <td className="py-3 px-3 min-w-[200px]">
                        <p className="font-medium text-[#0F172A]">{c.title}</p>
                        <p className="text-xs text-[#64748B]">{c.department}</p>
                      </td>
                      <td className="py-3 px-3 text-[#334155] whitespace-nowrap">{c.instructor}</td>
                      <td className="py-3 px-3 min-w-[160px]">
                        <p className="text-[#0F172A]">{c.term}</p>
                        <p className="text-xs text-[#64748B]">{c.schedule || 'TBA'}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F172A]">
                        {c.credits}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {graded} / {c.capacity}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            c.status === 'open'
                              ? 'text-[#166534]'
                              : c.status === 'full'
                              ? 'text-[#B45309]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {getStatusLabel(c.status)}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label={`Edit ${c.courseCode} ${c.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label={`Delete ${c.courseCode} ${c.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-modal-title"
        >
          <div className="w-full max-w-xl bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between">
              <h2 id="course-modal-title" className="text-base font-semibold text-[#0F172A]">
                {editing ? 'Edit Course' : 'Add Course'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close course form"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-code" className="block text-xs font-medium text-[#334155] mb-1">
                    Course Code *
                  </label>
                  <input
                    id="c-code"
                    type="text"
                    value={form.courseCode}
                    onChange={(e) => setForm({ ...form, courseCode: e.target.value.toUpperCase() })}
                    placeholder="CS-301"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md"
                  />
                  {errors.courseCode && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.courseCode}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-term" className="block text-xs font-medium text-[#334155] mb-1">
                    Term *
                  </label>
                  <select
                    id="c-term"
                    value={form.term}
                    onChange={(e) => setForm({ ...form, term: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                  >
                    {TERMS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="c-title" className="block text-xs font-medium text-[#334155] mb-1">
                    Course Title *
                  </label>
                  <input
                    id="c-title"
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Operating Systems"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                  {errors.title && <p className="text-xs text-[#B91C1C] mt-1">{errors.title}</p>}
                </div>
                <div>
                  <label htmlFor="c-dept" className="block text-xs font-medium text-[#334155] mb-1">
                    Department *
                  </label>
                  <select
                    id="c-dept"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="c-instructor" className="block text-xs font-medium text-[#334155] mb-1">
                    Instructor *
                  </label>
                  <input
                    id="c-instructor"
                    type="text"
                    value={form.instructor}
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                    placeholder="Prof. Rajeshwar Iyer"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                  {errors.instructor && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.instructor}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-credits" className="block text-xs font-medium text-[#334155] mb-1">
                    Credits (1–6) *
                  </label>
                  <input
                    id="c-credits"
                    type="number"
                    min={1}
                    max={6}
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md"
                  />
                  {errors.credits && <p className="text-xs text-[#B91C1C] mt-1">{errors.credits}</p>}
                </div>
                <div>
                  <label htmlFor="c-capacity" className="block text-xs font-medium text-[#334155] mb-1">
                    Seat Capacity *
                  </label>
                  <input
                    id="c-capacity"
                    type="number"
                    min={1}
                    max={500}
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md"
                  />
                  {errors.capacity && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.capacity}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-schedule" className="block text-xs font-medium text-[#334155] mb-1">
                    Schedule
                  </label>
                  <input
                    id="c-schedule"
                    type="text"
                    value={form.schedule}
                    onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                    placeholder="Mon/Wed 10:00 – 11:30"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="c-status" className="block text-xs font-medium text-[#334155] mb-1">
                    Status *
                  </label>
                  <select
                    id="c-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CourseStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
                  >
                    {COURSE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getStatusLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-4 border-t border-[#EDF0F4] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete course?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.courseCode} (${deleteTarget.title}) from the course catalog?`
            : ''
        }
        confirmLabel="Delete Course"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
