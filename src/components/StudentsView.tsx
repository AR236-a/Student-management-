import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Eye,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  GradeRecord,
  Student,
  StudentInput,
  StudentStatus,
} from '../types.ts';
import {
  calculateAttendanceRate,
  DEPARTMENTS,
  formatDateShort,
  getStatusLabel,
  todayIsoDate,
} from '../utils/academic.ts';
import {
  normalizeStudentInput,
  STUDENT_STATUSES,
  validateStudentInput,
  type ValidationErrors,
} from '../utils/validation.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

interface StudentsViewProps {
  students: Student[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  openNewSignal: number;
  onCreateStudent: (input: StudentInput) => Promise<void>;
  onUpdateStudent: (id: string, input: StudentInput) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onBulkDeleteStudents: (ids: string[]) => Promise<void>;
}

type SortKey = 'name' | 'studentCode' | 'gpa' | 'yearLevel' | 'enrollmentDate';

function emptyStudentForm(nextIndex: number): StudentInput {
  const padded = String(nextIndex).padStart(4, '0');
  return {
    studentCode: `RA261100301${padded}`,
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    department: DEPARTMENTS[0],
    program: '',
    yearLevel: 1,
    status: 'active',
    advisor: '',
    enrollmentDate: todayIsoDate(),
    gpa: 0,
    creditsCompleted: 0,
    notes: '',
  };
}

function statusTextColor(status: StudentStatus): string {
  switch (status) {
    case 'active':
      return 'text-[#166534]';
    case 'probation':
      return 'text-[#B91C1C]';
    case 'leave':
      return 'text-[#B45309]';
    case 'graduated':
      return 'text-[#16324F]';
  }
}

export function StudentsView({
  students,
  grades,
  attendance,
  openNewSignal,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBulkDeleteStudents,
}: StudentsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('studentCode');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentInput>(() => emptyStudentForm(students.length + 1));
  const [errors, setErrors] = useState<ValidationErrors<keyof StudentInput>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (openNewSignal > 0) {
      openCreateModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewSignal]);

  const departments = useMemo(() => {
    const set = new Set<string>(students.map((s) => s.department));
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = students.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (departmentFilter !== 'all' && s.department !== departmentFilter) return false;
      if (!q) return true;
      const haystack = `${s.studentCode} ${s.firstName} ${s.lastName} ${s.email} ${s.program} ${s.department} ${s.advisor}`.toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') {
        cmp = `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
      } else if (sortKey === 'studentCode') {
        cmp = a.studentCode.localeCompare(b.studentCode);
      } else if (sortKey === 'gpa') {
        cmp = a.gpa - b.gpa;
      } else if (sortKey === 'yearLevel') {
        cmp = a.yearLevel - b.yearLevel;
      } else {
        cmp = a.enrollmentDate.localeCompare(b.enrollmentDate);
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [students, searchQuery, statusFilter, departmentFilter, sortKey, sortAsc]);

  const detailStudent = detailStudentId
    ? students.find((s) => s.id === detailStudentId) ?? null
    : null;

  const detailGrades = detailStudent
    ? grades.filter((g) => g.studentId === detailStudent.id)
    : [];
  const detailAttendance = detailStudent
    ? attendance.filter((a) => a.studentId === detailStudent.id)
    : [];

  function openCreateModal() {
    setEditingStudent(null);
    setForm(emptyStudentForm(students.length + 1));
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  function openEditModal(student: Student) {
    setEditingStudent(student);
    setForm({
      studentCode: student.studentCode,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      phone: student.phone,
      department: student.department,
      program: student.program,
      yearLevel: student.yearLevel,
      status: student.status,
      advisor: student.advisor,
      enrollmentDate: student.enrollmentDate,
      gpa: student.gpa,
      creditsCompleted: student.creditsCompleted,
      notes: student.notes,
    });
    setErrors({});
    setSubmitError(null);
    setModalOpen(true);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key !== 'gpa');
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateStudentInput(form);
    setErrors(validation.errors);
    if (!validation.valid) return;

    const normalized = normalizeStudentInput(form);
    setSaving(true);
    setSubmitError(null);
    try {
      if (editingStudent) {
        await onUpdateStudent(editingStudent.id, normalized);
      } else {
        await onCreateStudent(normalized);
      }
      setModalOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteStudent(deleteTarget.id);
      if (detailStudentId === deleteTarget.id) setDetailStudentId(null);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmBulkDelete() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setDeleting(true);
    try {
      await onBulkDeleteStudents(ids);
      setSelectedIds(new Set());
      if (detailStudentId && ids.includes(detailStudentId)) setDetailStudentId(null);
      setBulkDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-[#E2E5EB] rounded-lg p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="student-search" className="sr-only">
              Search students
            </label>
            <input
              id="student-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ID, email, advisor..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#16324F]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2F5F9] rounded-md overflow-x-auto">
            {(['all', ...STUDENT_STATUSES] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-[#16324F] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {status === 'all' ? 'All' : getStatusLabel(status)}
              </button>
            ))}
          </div>

          <label htmlFor="department-filter" className="sr-only">
            Filter by department
          </label>
          <select
            id="department-filter"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] focus:border-[#16324F]"
          >
            <option value="all">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete selected ({selectedIds.size})
            </button>
          )}
          <span className="text-xs text-[#64748B] font-mono tabular-nums whitespace-nowrap">
            {filteredStudents.length} of {students.length}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-medium text-[#0F172A] mb-1">No matching students</p>
            <p className="text-sm text-[#64748B] mb-5">
              {students.length === 0
                ? 'Start by adding your first student to the roster.'
                : 'Try adjusting your search or filter criteria.'}
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Student
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" data-testid="students-table">
              <thead>
                <tr className="border-b border-[#E2E5EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible students"
                      checked={
                        filteredStudents.length > 0 &&
                        selectedIds.size === filteredStudents.length
                      }
                      onChange={toggleSelectAll}
                      className="rounded border-[#CBD5E1] accent-[#16324F]"
                    />
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('studentCode')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                    >
                      Reg. No.
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                    >
                      Student
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Department · Programme</th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('yearLevel')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                    >
                      Year
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('gpa')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                    >
                      CGPA
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-sm">
                {filteredStudents.map((s) => {
                  const fullName = `${s.firstName} ${s.lastName}`;
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 pl-4 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${fullName}`}
                          checked={selectedIds.has(s.id)}
                          onChange={() => toggleSelect(s.id)}
                          className="rounded border-[#CBD5E1] accent-[#16324F]"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                        {s.studentCode}
                      </td>
                      <td className="py-2.5 px-3 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => setDetailStudentId(s.id)}
                          className="text-left group cursor-pointer"
                        >
                          <p className="font-medium text-[#0F172A] group-hover:text-[#16324F] group-hover:underline">
                            {fullName}
                          </p>
                          <p className="text-xs text-[#64748B] truncate max-w-[240px]">{s.email}</p>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 min-w-[210px]">
                        <p className="text-[#0F172A]">{s.department}</p>
                        <p className="text-xs text-[#64748B]">{s.program}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        Year {s.yearLevel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium tabular-nums text-[#0F172A] whitespace-nowrap">
                        {s.gpa.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${statusTextColor(s.status)}`}>
                          {getStatusLabel(s.status)}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailStudentId(s.id)}
                            aria-label={`View profile for ${fullName}`}
                            className="p-1.5 text-[#64748B] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            aria-label={`Edit ${fullName}`}
                            className="p-1.5 text-[#64748B] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            aria-label={`Delete ${fullName}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded transition-colors cursor-pointer"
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
        >
          <div className="w-full max-w-2xl bg-white border border-[#E2E5EB] rounded-lg my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between">
              <h2 id="student-modal-title" className="text-base font-semibold text-[#0F172A]">
                {editingStudent ? 'Edit Student Record' : 'Add Student Record'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close student form"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {submitError && (
                <div role="alert" className="p-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                  {submitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="f-studentCode" className="block text-xs font-medium text-[#334155] mb-1">
                    Register Number *
                  </label>
                  <input
                    id="f-studentCode"
                    type="text"
                    value={form.studentCode}
                    onChange={(e) => setForm({ ...form, studentCode: e.target.value.toUpperCase() })}
                    placeholder="RA2611003010009"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.studentCode && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.studentCode}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-enrollmentDate" className="block text-xs font-medium text-[#334155] mb-1">
                    Admission Date *
                  </label>
                  <input
                    id="f-enrollmentDate"
                    type="date"
                    value={form.enrollmentDate}
                    onChange={(e) => setForm({ ...form, enrollmentDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.enrollmentDate && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.enrollmentDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-firstName" className="block text-xs font-medium text-[#334155] mb-1">
                    First Name *
                  </label>
                  <input
                    id="f-firstName"
                    type="text"
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.firstName && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.firstName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-lastName" className="block text-xs font-medium text-[#334155] mb-1">
                    Last Name *
                  </label>
                  <input
                    id="f-lastName"
                    type="text"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.lastName && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.lastName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Email *
                  </label>
                  <input
                    id="f-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="student@srmist.edu.in"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.email && <p className="text-xs text-[#B91C1C] mt-1">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="f-phone" className="block text-xs font-medium text-[#334155] mb-1">
                    Phone
                  </label>
                  <input
                    id="f-phone"
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98450 11200"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.phone && <p className="text-xs text-[#B91C1C] mt-1">{errors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="f-department" className="block text-xs font-medium text-[#334155] mb-1">
                    Department *
                  </label>
                  <select
                    id="f-department"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  {errors.department && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.department}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-program" className="block text-xs font-medium text-[#334155] mb-1">
                    Degree Programme *
                  </label>
                  <input
                    id="f-program"
                    type="text"
                    value={form.program}
                    onChange={(e) => setForm({ ...form, program: e.target.value })}
                    placeholder="B.Tech Computer Science"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.program && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.program}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-yearLevel" className="block text-xs font-medium text-[#334155] mb-1">
                    Year Level (1–6) *
                  </label>
                  <input
                    id="f-yearLevel"
                    type="number"
                    min={1}
                    max={6}
                    value={form.yearLevel}
                    onChange={(e) => setForm({ ...form, yearLevel: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.yearLevel && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.yearLevel}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="f-status" className="block text-xs font-medium text-[#334155] mb-1">
                    Enrollment Status *
                  </label>
                  <select
                    id="f-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  >
                    {STUDENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {getStatusLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="f-gpa" className="block text-xs font-medium text-[#334155] mb-1">
                    Cumulative CGPA (0.00–10.00) *
                  </label>
                  <input
                    id="f-gpa"
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    value={form.gpa}
                    onChange={(e) => setForm({ ...form, gpa: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.gpa && <p className="text-xs text-[#B91C1C] mt-1">{errors.gpa}</p>}
                </div>

                <div>
                  <label htmlFor="f-credits" className="block text-xs font-medium text-[#334155] mb-1">
                    Credits Completed *
                  </label>
                  <input
                    id="f-credits"
                    type="number"
                    min={0}
                    max={240}
                    value={form.creditsCompleted}
                    onChange={(e) => setForm({ ...form, creditsCompleted: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.creditsCompleted && (
                    <p className="text-xs text-[#B91C1C] mt-1">{errors.creditsCompleted}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="f-advisor" className="block text-xs font-medium text-[#334155] mb-1">
                    Faculty Advisor
                  </label>
                  <input
                    id="f-advisor"
                    type="text"
                    value={form.advisor}
                    onChange={(e) => setForm({ ...form, advisor: e.target.value })}
                    placeholder="Prof. Rajeshwar Iyer"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="f-notes" className="block text-xs font-medium text-[#334155] mb-1">
                    Advising Notes
                  </label>
                  <textarea
                    id="f-notes"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
                  />
                  {errors.notes && <p className="text-xs text-[#B91C1C] mt-1">{errors.notes}</p>}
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
                  className="px-5 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Slide-Over Drawer */}
      {detailStudent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-detail-title"
        >
          <div className="w-full max-w-lg bg-white h-full border-l border-[#E2E5EB] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between gap-4 no-print">
              <div className="min-w-0">
                <p className="font-mono text-xs text-[#64748B]">{detailStudent.studentCode}</p>
                <h2 id="student-detail-title" className="text-lg font-semibold text-[#0F172A] truncate">
                  {detailStudent.firstName} {detailStudent.lastName}
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  aria-label="Print student transcript"
                  className="p-2 text-[#475569] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded-md cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(detailStudent)}
                  aria-label={`Edit ${detailStudent.firstName} ${detailStudent.lastName}`}
                  className="p-2 text-[#475569] hover:text-[#16324F] hover:bg-[#F2F5F9] rounded-md cursor-pointer"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDetailStudentId(null)}
                  aria-label="Close student profile"
                  className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-3 gap-4 pb-5 border-b border-[#EDF0F4]">
                <div>
                  <p className="text-xs text-[#64748B] mb-1">CGPA</p>
                  <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {detailStudent.gpa.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Credits</p>
                  <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {detailStudent.creditsCompleted}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B] mb-1">Attendance</p>
                  <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                    {detailAttendance.length > 0
                      ? `${calculateAttendanceRate(detailAttendance).toFixed(0)}%`
                      : '—'}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-y-4 gap-x-4 text-sm">
                <div>
                  <dt className="text-xs text-[#64748B]">Status</dt>
                  <dd className={`font-medium ${statusTextColor(detailStudent.status)}`}>
                    {getStatusLabel(detailStudent.status)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Year Level</dt>
                  <dd className="text-[#0F172A]">Year {detailStudent.yearLevel}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-[#64748B]">Program</dt>
                  <dd className="text-[#0F172A]">
                    {detailStudent.program} · {detailStudent.department}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Email</dt>
                  <dd className="text-[#0F172A] break-all">{detailStudent.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Phone</dt>
                  <dd className="text-[#0F172A]">{detailStudent.phone || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Advisor</dt>
                  <dd className="text-[#0F172A]">{detailStudent.advisor || 'Unassigned'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Enrolled</dt>
                  <dd className="text-[#0F172A]">{formatDateShort(detailStudent.enrollmentDate)}</dd>
                </div>
                {detailStudent.notes && (
                  <div className="col-span-2">
                    <dt className="text-xs text-[#64748B] mb-1">Advising Notes</dt>
                    <dd className="text-[#334155] leading-relaxed bg-[#F8FAFC] border border-[#EDF0F4] rounded-md p-3">
                      {detailStudent.notes}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="pt-4 border-t border-[#EDF0F4]">
                <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                  Transcript Grades ({detailGrades.length})
                </h3>
                {detailGrades.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No course grades recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#EDF0F4] border border-[#EDF0F4] rounded-md">
                    {detailGrades.map((g) => (
                      <div key={g.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-[#0F172A] truncate">{g.courseTitle}</p>
                          <p className="text-xs text-[#64748B]">
                            {g.courseCode} · {g.term} · {g.credits} cr
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#16324F] tabular-nums shrink-0">
                          {g.letterGrade} ({g.numericScore})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#EDF0F4]">
                <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
                  Attendance History ({detailAttendance.length})
                </h3>
                {detailAttendance.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No attendance entries logged yet.</p>
                ) : (
                  <div className="divide-y divide-[#EDF0F4] border border-[#EDF0F4] rounded-md">
                    {detailAttendance.map((a) => (
                      <div key={a.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-mono text-xs text-[#0F172A]">
                            {formatDateShort(a.date)} · {a.courseCode}
                          </p>
                          {a.notes && <p className="text-xs text-[#64748B] mt-0.5">{a.notes}</p>}
                        </div>
                        <span className="text-xs font-medium text-[#334155]">
                          {getStatusLabel(a.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete student record?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.firstName} ${deleteTarget.lastName} (${deleteTarget.studentCode}) from the roster? Associated grades and attendance entries will remain archived unless deleted separately.`
            : ''
        }
        confirmLabel="Delete Student"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        title={`Delete ${selectedIds.size} selected students?`}
        description="This permanently removes the selected student records from the current workspace."
        confirmLabel={`Delete ${selectedIds.size} Students`}
        destructive
        busy={deleting}
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
}
