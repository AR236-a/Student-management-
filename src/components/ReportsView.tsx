import { useMemo, useState } from 'react';
import { Download, FileCode2, FileSpreadsheet, Printer } from 'lucide-react';
import type {
  AttendanceRecord,
  Course,
  ExportFormat,
  GradeRecord,
  ReportType,
  Student,
  StudentStatus,
} from '../types.ts';
import { buildReportTable, getStatusLabel } from '../utils/academic.ts';
import { STUDENT_STATUSES } from '../utils/validation.ts';

interface ReportsViewProps {
  students: Student[];
  courses: Course[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  institutionName: string;
}

const REPORT_TYPES: Array<{ id: ReportType; label: string; description: string }> = [
  { id: 'roster', label: 'Student Roster', description: 'Enrollment profiles, contact info, CGPAs, and advisors' },
  { id: 'transcripts', label: 'Academic Transcripts', description: 'All recorded course grades, credits, and grade points' },
  { id: 'courses', label: 'Course Enrollment', description: 'Scheduled courses, instructors, terms, and seat counts' },
  { id: 'attendance', label: 'Attendance Log', description: 'Daily session attendance records and notes' },
  { id: 'summary', label: 'Cohort Summary', description: 'Department roll-ups, shares, and mean CGPA' },
];

export function ReportsView({
  students,
  courses,
  grades,
  attendance,
  institutionName,
}: ReportsViewProps) {
  const [reportType, setReportType] = useState<ReportType>('roster');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportMessage, setExportMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const departments = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.department))).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (departmentFilter !== 'all' && s.department !== departmentFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [students, departmentFilter, statusFilter]);

  const filteredStudentIds = useMemo(
    () => new Set(filteredStudents.map((s) => s.id)),
    [filteredStudents]
  );

  const filteredGrades = useMemo(() => {
    if (departmentFilter === 'all' && statusFilter === 'all') return grades;
    return grades.filter((g) => filteredStudentIds.has(g.studentId));
  }, [grades, filteredStudentIds, departmentFilter, statusFilter]);

  const filteredAttendance = useMemo(() => {
    if (departmentFilter === 'all' && statusFilter === 'all') return attendance;
    return attendance.filter((a) => filteredStudentIds.has(a.studentId));
  }, [attendance, filteredStudentIds, departmentFilter, statusFilter]);

  const filteredCourses = useMemo(() => {
    if (departmentFilter === 'all') return courses;
    return courses.filter((c) => c.department === departmentFilter);
  }, [courses, departmentFilter]);

  const report = useMemo(
    () =>
      buildReportTable(
        reportType,
        filteredStudents,
        filteredCourses,
        filteredGrades,
        filteredAttendance
      ),
    [reportType, filteredStudents, filteredCourses, filteredGrades, filteredAttendance]
  );

  async function handleExport(format: ExportFormat) {
    setExporting(format);
    setExportMessage(null);
    try {
      const response = await fetch('/api/reports/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType,
          format,
          institutionName,
          students: filteredStudents,
          courses: filteredCourses,
          grades: filteredGrades,
          attendance: filteredAttendance,
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: 'Export failed.' }));
        throw new Error(body.error || 'Unable to generate export.');
      }

      const blob = await response.blob();
      const cd = response.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(cd);
      const filename = match ? match[1] : `srm-${reportType}.${format}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportMessage({ kind: 'ok', text: `Downloaded ${filename}` });
    } catch (err) {
      setExportMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to export report.',
      });
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Report Type Selector */}
      <section className="bg-white border border-[#E2E5EB] rounded-lg p-6 no-print">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
          {REPORT_TYPES.map((rt) => {
            const active = reportType === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => setReportType(rt.id)}
                className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F2F5F9] border-[#16324F]'
                    : 'bg-white border-[#E2E5EB] hover:bg-[#F8FAFC]'
                }`}
              >
                <p className={`text-sm font-semibold mb-1 ${active ? 'text-[#16324F]' : 'text-[#0F172A]'}`}>
                  {rt.label}
                </p>
                <p className="text-xs text-[#64748B] leading-snug">{rt.description}</p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-5 border-t border-[#EDF0F4]">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="rep-dept" className="sr-only">
                Filter report by department
              </label>
              <select
                id="rep-dept"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
              >
                <option value="all">All departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rep-status" className="sr-only">
                Filter report by student status
              </label>
              <select
                id="rep-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentStatus)}
                className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md"
              >
                <option value="all">All statuses</option>
                {STUDENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {getStatusLabel(st)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              {exporting === 'csv' ? 'Exporting...' : 'Download CSV'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#16324F] bg-[#F2F5F9] rounded-md hover:bg-[#E6EDF4] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileCode2 className="w-4 h-4" aria-hidden="true" />
              {exporting === 'json' ? 'Exporting...' : 'Download JSON'}
            </button>
            <button
              type="button"
              onClick={() => handleExport('html')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {exporting === 'html' ? 'Preparing...' : 'Download HTML'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Print Preview
            </button>
          </div>
        </div>

        {exportMessage && (
          <p
            role="status"
            className={`mt-4 text-xs font-medium ${
              exportMessage.kind === 'ok' ? 'text-[#166534]' : 'text-[#B91C1C]'
            }`}
          >
            {exportMessage.text}
          </p>
        )}
      </section>

      {/* Live Preview Table */}
      <section className="bg-white border border-[#E2E5EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EDF0F4] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">{report.title}</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {institutionName} · {report.subtitle}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#64748B]">
            Live preview · {report.rows.length} rows
          </span>
        </div>

        {report.rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#64748B]">
            No records match the current report filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" data-testid="report-preview-table">
              <thead>
                <tr className="border-b border-[#E2E5EB] bg-[#F8FAFC] text-[11px] font-medium text-[#64748B]">
                  {report.headers.map((h) => (
                    <th key={h} className="py-2.5 px-3 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F4] text-xs">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FAFC]">
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="py-2.5 px-3 text-[#334155] whitespace-nowrap tabular-nums"
                      >
                        {cell}
                      </td>
                    ))}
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
