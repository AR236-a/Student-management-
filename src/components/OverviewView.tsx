import { ArrowRight, Database, FileSpreadsheet, Plus } from 'lucide-react';
import type { AppSection, AttendanceRecord, CohortSummary, Course, GradeRecord, Student } from '../types.ts';
import { formatDateShort, getStatusLabel } from '../utils/academic.ts';

interface OverviewViewProps {
  summary: CohortSummary;
  students: Student[];
  courses: Course[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  hasSeeded: boolean;
  isPreviewMode: boolean;
  seeding: boolean;
  onLoadSampleCohort: () => void;
  onNavigate: (section: AppSection) => void;
  onOpenNewStudent: () => void;
}

export function OverviewView({
  summary,
  students,
  grades,
  attendance,
  hasSeeded,
  isPreviewMode,
  seeding,
  onLoadSampleCohort,
  onNavigate,
  onOpenNewStudent,
}: OverviewViewProps) {
  const isEmpty = students.length === 0;

  if (isEmpty) {
    return (
      <div className="max-w-2xl mx-auto mt-10 bg-white border border-[#E2E5EB] rounded-lg p-10 text-center">
        <Database className="w-10 h-10 text-[#16324F] mx-auto mb-4" aria-hidden="true" />
        <h2 className="font-display text-xl font-semibold text-[#0F172A] mb-2">
          Your registrar ledger is ready
        </h2>
        <p className="text-sm text-[#475569] leading-relaxed mb-7 max-w-md mx-auto">
          Add your first student record manually, or load a starter cohort of 8 students, 5
          courses, grades, and attendance logs to explore reporting right away.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenNewStudent}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add First Student
          </button>
          {!isPreviewMode && !hasSeeded && (
            <button
              type="button"
              onClick={onLoadSampleCohort}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#16324F] bg-[#F2F5F9] rounded-md hover:bg-[#E6EDF4] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {seeding ? 'Loading sample cohort...' : 'Load Sample Cohort'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const maxDeptCount = Math.max(1, ...summary.departmentBreakdown.map((d) => d.count));
  const maxBandCount = Math.max(1, ...summary.gpaDistribution.map((b) => b.count));

  const academicWatch = students
    .filter((s) => s.status === 'probation' || s.gpa < 6.0)
    .sort((a, b) => a.gpa - b.gpa)
    .slice(0, 5);

  const honorRoll = students
    .filter((s) => s.gpa >= 8.5)
    .sort((a, b) => b.gpa - a.gpa)
    .slice(0, 5);

  const recentGrades = [...grades].slice(0, 6);
  const recentAbsences = attendance.filter((a) => a.status === 'absent' || a.status === 'late').slice(0, 5);

  return (
    <div className="space-y-8">
      {/* KPI strip separated by clean hairlines */}
      <section aria-label="Key academic metrics" className="bg-white border border-[#E2E5EB] rounded-lg grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EDF0F4]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Total Students</p>
          <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
            {summary.totalStudents}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {summary.activeStudents} active · {summary.graduatedStudents} graduated
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Cohort Average CGPA</p>
          <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
            {summary.averageGpa.toFixed(2)}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {summary.honorRollCount} with Distinction (8.50+)
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Attendance Rate</p>
          <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
            {summary.totalAttendanceRecords > 0 ? `${summary.attendanceRate.toFixed(1)}%` : '—'}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {summary.totalAttendanceRecords} logged sessions
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B] mb-2">Scheduled Courses</p>
          <p className="font-mono text-3xl font-semibold text-[#0F172A] tabular-nums">
            {summary.totalCourses}
          </p>
          <p className="text-xs text-[#64748B] mt-2">
            {summary.openCourses} open · {summary.totalGradeRecords} grades entered
          </p>
        </div>
      </section>

      {/* Distribution charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#E2E5EB] rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Enrollment by Department</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Student count and mean CGPA per department</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16324F] hover:underline cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Export report
            </button>
          </div>
          <div className="space-y-4">
            {summary.departmentBreakdown.map((dept) => (
              <div key={dept.department}>
                <div className="flex items-center justify-between gap-4 text-sm mb-1.5">
                  <span className="font-medium text-[#0F172A] truncate">{dept.department}</span>
                  <span className="font-mono text-xs text-[#475569] tabular-nums shrink-0">
                    {dept.count} {dept.count === 1 ? 'student' : 'students'} · {dept.avgGpa.toFixed(2)} CGPA
                  </span>
                </div>
                <div className="w-full h-2 bg-[#EDF0F4] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#16324F] rounded-sm transition-all duration-300"
                    style={{ width: `${(dept.count / maxDeptCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E2E5EB] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">CGPA Distribution</h2>
            <p className="text-xs text-[#64748B] mt-0.5 mb-6">Students grouped by 10-point CGPA band</p>
            <div className="space-y-4">
              {summary.gpaDistribution.map((band) => (
                <div key={band.band} className="grid grid-cols-[96px_1fr_36px] items-center gap-3">
                  <span className="font-mono text-xs text-[#475569] tabular-nums">{band.band}</span>
                  <div className="h-2.5 bg-[#EDF0F4] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#295682] rounded-sm transition-all duration-300"
                      style={{ width: `${(band.count / maxBandCount) * 100}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums text-right">
                    {band.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#EDF0F4] flex items-center justify-between text-xs text-[#64748B]">
            <span>{summary.probationStudents} on academic probation</span>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1 font-medium text-[#16324F] hover:underline cursor-pointer"
            >
              Open roster
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Actionable Academic Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">First Class with Distinction</h2>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">CGPA &ge; 8.50</span>
          </div>
          {honorRoll.length === 0 ? (
            <p className="p-6 text-sm text-[#64748B]">No students currently meet the 8.50 CGPA distinction threshold.</p>
          ) : (
            <div className="divide-y divide-[#EDF0F4]">
              {honorRoll.map((s) => (
                <div key={s.id} className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {s.firstName} {s.lastName}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {s.studentCode} · {s.department}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#166534] tabular-nums shrink-0">
                    {s.gpa.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F172A]">Academic Watch &amp; Absences</h2>
            <span className="text-xs text-[#64748B]">Needs advising review</span>
          </div>
          <div className="divide-y divide-[#EDF0F4]">
            {academicWatch.map((s) => (
              <div key={s.id} className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">
                    {s.firstName} {s.lastName}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {getStatusLabel(s.status)} · {s.advisor || 'Unassigned advisor'}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#B45309] tabular-nums shrink-0">
                  {s.gpa.toFixed(2)}
                </span>
              </div>
            ))}
            {academicWatch.length === 0 && recentAbsences.length === 0 && (
              <p className="p-6 text-sm text-[#64748B]">All enrolled students are in good academic standing.</p>
            )}
            {recentAbsences.slice(0, 3).map((a) => (
              <div key={a.id} className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#F8FAFC]">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0F172A] truncate">{a.studentName}</p>
                  <p className="text-xs text-[#64748B] truncate">
                    {a.courseCode} · {formatDateShort(a.date)}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    a.status === 'absent' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                  }`}
                >
                  {getStatusLabel(a.status)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Grade Entries */}
      <section className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF0F4] flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Recent Grade Entries</h2>
          <button
            type="button"
            onClick={() => onNavigate('grades')}
            className="text-xs font-medium text-[#16324F] hover:underline cursor-pointer whitespace-nowrap"
          >
            View gradebook
          </button>
        </div>
        {recentGrades.length === 0 ? (
          <p className="p-6 text-sm text-[#64748B]">No grades recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E5EB] text-xs font-medium text-[#64748B] bg-[#F8FAFC]">
                  <th className="py-2.5 px-6">Student</th>
                  <th className="py-2.5 px-4">Course</th>
                  <th className="py-2.5 px-4">Term</th>
                  <th className="py-2.5 px-4 text-right">Score</th>
                  <th className="py-2.5 px-6 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-sm">
                {recentGrades.map((g) => (
                  <tr key={g.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-6 font-medium text-[#0F172A] whitespace-nowrap">
                      {g.studentName}
                    </td>
                    <td className="py-2.5 px-4 text-[#475569] whitespace-nowrap">
                      <span className="font-mono text-xs text-[#64748B] mr-2">{g.courseCode}</span>
                      {g.courseTitle}
                    </td>
                    <td className="py-2.5 px-4 text-[#64748B] whitespace-nowrap">{g.term}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                      {g.numericScore.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-6 text-right font-mono font-semibold tabular-nums text-[#16324F]">
                      {g.letterGrade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
