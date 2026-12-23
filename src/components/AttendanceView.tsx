import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type {
  AttendanceInput,
  AttendanceRecord,
  AttendanceStatus,
  Course,
  Student,
} from '../types.ts';
import {
  calculateAttendanceRate,
  formatDateShort,
  getStatusLabel,
  todayIsoDate,
} from '../utils/academic.ts';
import { ATTENDANCE_STATUSES, validateAttendanceInput } from '../utils/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface AttendanceViewProps {
  attendance: AttendanceRecord[];
  students: Student[];
  courses: Course[];
  openNewSignal: number;
  onCreateAttendance: (input: AttendanceInput) => Promise<void>;
  onUpdateAttendance: (id: string, status: AttendanceStatus, notes: string) => Promise<void>;
  onDeleteAttendance: (id: string) => Promise<void>;
}

function statusColor(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'text-[#166534]';
    case 'late':
      return 'text-[#B45309]';
    case 'absent':
      return 'text-[#B91C1C]';
    case 'excused':
      return 'text-[#16324F]';
  }
}

export function AttendanceView({
  attendance,
  students,
  courses,
  openNewSignal,
  onCreateAttendance,
  onUpdateAttendance,
  onDeleteAttendance,
}: AttendanceViewProps) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [date, setDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<AttendanceStatus>('present');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [filterCourse, setFilterCourse] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | AttendanceStatus>('all');
  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!courseId && courses[0]?.id) setCourseId(courses[0].id);
    if (!studentId && students[0]?.id) setStudentId(students[0].id);
  }, [courses, students, courseId, studentId]);

  useEffect(() => {
    if (openNewSignal > 0) {
      document.getElementById('att-student')?.focus();
    }
  }, [openNewSignal]);

  const filtered = useMemo(() => {
    return attendance
      .filter((a) => {
        if (filterCourse !== 'all' && a.courseId !== filterCourse) return false;
        if (filterStatus !== 'all' && a.status !== filterStatus) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.studentName.localeCompare(b.studentName));
  }, [attendance, filterCourse, filterStatus]);

  const rate = attendance.length > 0 ? calculateAttendanceRate(filtered) : 0;

  async function handleRecordSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateAttendanceInput({ studentId, courseId, date, status, notes });
    if (!validation.valid) {
      const firstErr = Object.values(validation.errors)[0];
      setError(firstErr ?? 'Check attendance entry fields.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onCreateAttendance({ studentId, courseId, date, status, notes });
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteAttendance(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Log Attendance Entry Form */}
      <section className="bg-white border border-[#E2E5EB] rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Log Session Attendance</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Record daily presence, tardiness, absences, or excused leave.
            </p>
          </div>
          {filtered.length > 0 && (
            <span className="font-mono text-sm font-semibold text-[#16324F] tabular-nums">
              {rate.toFixed(1)}% attendance rate
            </span>
          )}
        </div>

        {students.length === 0 || courses.length === 0 ? (
          <p className="text-sm text-[#64748B]">
            Add at least one student and one course before logging attendance.
          </p>
        ) : (
          <form onSubmit={handleRecordSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label htmlFor="att-student" className="block text-xs font-medium text-[#334155] mb-1">
                Student
              </label>
              <select
                id="att-student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label htmlFor="att-course" className="block text-xs font-medium text-[#334155] mb-1">
                Course
              </label>
              <select
                id="att-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.courseCode} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="att-date" className="block text-xs font-medium text-[#334155] mb-1">
                Date
              </label>
              <input
                id="att-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="att-status" className="block text-xs font-medium text-[#334155] mb-1">
                Status
              </label>
              <select
                id="att-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {getStatusLabel(st)}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {saving ? 'Saving...' : 'Save Entry'}
              </button>
            </div>
            <div className="md:col-span-12">
              <label htmlFor="att-notes" className="sr-only">
                Attendance notes
              </label>
              <input
                id="att-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (e.g. excused medical appointment, arrived 10 min late)"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
              />
              {error && <p className="text-xs text-[#B91C1C] mt-1">{error}</p>}
            </div>
          </form>
        )}
      </section>

      {/* Filter bar & log table */}
      <div className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF0F4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="att-filter-course" className="sr-only">
              Filter log by course
            </label>
            <select
              id="att-filter-course"
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
            >
              <option value="all">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.courseCode}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-[#F2F5F9] rounded-md">
              {(['all', ...ATTENDANCE_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    filterStatus === st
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
            {filtered.length} records
          </span>
        </div>

        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#64748B]">No attendance entries match this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E5EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">Date</th>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-sm">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 pl-6 pr-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {formatDateShort(a.date)}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-[#0F172A]">{a.studentName}</p>
                      <p className="font-mono text-xs text-[#64748B]">{a.studentCode}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                      {a.courseCode}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <label htmlFor={`att-row-${a.id}`} className="sr-only">
                        Attendance status for {a.studentName} on {a.date}
                      </label>
                      <select
                        id={`att-row-${a.id}`}
                        value={a.status}
                        onChange={(e) =>
                          onUpdateAttendance(a.id, e.target.value as AttendanceStatus, a.notes)
                        }
                        className={`text-xs font-medium bg-transparent border border-[#E2E5EB] rounded px-2 py-1 cursor-pointer ${statusColor(a.status)}`}
                      >
                        {ATTENDANCE_STATUSES.map((st) => (
                          <option key={st} value={st} className="text-[#0F172A]">
                            {getStatusLabel(st)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#475569] max-w-[260px] truncate">
                      {a.notes || '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(a)}
                        aria-label={`Delete attendance for ${a.studentName} on ${a.date}`}
                        className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete attendance entry?"
        description={
          deleteTarget
            ? `Remove attendance log for ${deleteTarget.studentName} (${deleteTarget.courseCode}) on ${formatDateShort(deleteTarget.date)}?`
            : ''
        }
        confirmLabel="Delete Entry"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
