import type {
  AttendanceRecord,
  CohortSummary,
  Course,
  GradeRecord,
  LetterGrade,
  ReportType,
  Student,
} from '../types.ts';

export const LETTER_GRADE_POINTS: Record<LetterGrade, number> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  P: 4,
  F: 0,
};

export const LETTER_GRADES: LetterGrade[] = ['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F'];

export const DEPARTMENTS = [
  'Computer Science & Engg.',
  'Electronics & Comm.',
  'Mechanical Engineering',
  'Economics',
  'Biotechnology',
  'Mathematics',
  'Architecture',
  'Humanities',
];

export const TERMS = ['Odd Sem 2026', 'Even Sem 2026', 'Summer Term 2026', 'Odd Sem 2025'];

export function scoreToLetterGrade(score: number): LetterGrade {
  const clamped = Math.max(0, Math.min(100, score));
  if (clamped >= 90) return 'O';
  if (clamped >= 80) return 'A+';
  if (clamped >= 70) return 'A';
  if (clamped >= 60) return 'B+';
  if (clamped >= 55) return 'B';
  if (clamped >= 50) return 'C';
  if (clamped >= 40) return 'P';
  return 'F';
}

export function letterToGradePoints(letter: LetterGrade): number {
  return LETTER_GRADE_POINTS[letter] ?? 0;
}

export function calculateWeightedGpa(grades: Pick<GradeRecord, 'credits' | 'gradePoints'>[]): number {
  if (grades.length === 0) return 0;
  let totalCredits = 0;
  let totalWeighted = 0;
  for (const g of grades) {
    if (g.credits > 0 && Number.isFinite(g.gradePoints)) {
      totalCredits += g.credits;
      totalWeighted += g.credits * g.gradePoints;
    }
  }
  if (totalCredits === 0) return 0;
  return Math.round((totalWeighted / totalCredits) * 100) / 100;
}

export function calculateAttendanceRate(
  records: Pick<AttendanceRecord, 'status'>[]
): number {
  const countable = records.filter((r) => r.status !== 'excused');
  if (countable.length === 0) return 100;
  const presentWeight = countable.reduce((acc, r) => {
    if (r.status === 'present') return acc + 1;
    if (r.status === 'late') return acc + 0.75;
    return acc;
  }, 0);
  return Math.round((presentWeight / countable.length) * 1000) / 10;
}

export function computeCohortSummary(
  students: Student[],
  courses: Course[],
  grades: GradeRecord[],
  attendance: AttendanceRecord[]
): CohortSummary {
  const totalStudents = students.length;
  const activeStudents = students.filter((s) => s.status === 'active').length;
  const probationStudents = students.filter((s) => s.status === 'probation').length;
  const graduatedStudents = students.filter((s) => s.status === 'graduated').length;
  const leaveStudents = students.filter((s) => s.status === 'leave').length;
  const honorRollCount = students.filter((s) => s.gpa >= 8.5).length;

  const averageGpa =
    totalStudents === 0
      ? 0
      : Math.round((students.reduce((sum, s) => sum + s.gpa, 0) / totalStudents) * 100) / 100;

  const attendanceRate = attendance.length === 0 ? 0 : calculateAttendanceRate(attendance);

  const deptMap = new Map<string, { count: number; gpaSum: number }>();
  for (const s of students) {
    const entry = deptMap.get(s.department) ?? { count: 0, gpaSum: 0 };
    entry.count += 1;
    entry.gpaSum += s.gpa;
    deptMap.set(s.department, entry);
  }

  const departmentBreakdown = Array.from(deptMap.entries())
    .map(([department, { count, gpaSum }]) => ({
      department,
      count,
      avgGpa: Math.round((gpaSum / count) * 100) / 100,
      share: totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));

  const bands = [
    { band: '8.5 – 10.0', min: 8.5, max: 10.01 },
    { band: '7.0 – 8.49', min: 7.0, max: 8.5 },
    { band: '6.0 – 6.99', min: 6.0, max: 7.0 },
    { band: 'Below 6.0', min: 0, max: 6.0 },
  ];

  const gpaDistribution = bands.map((b) => ({
    band: b.band,
    count: students.filter((s) => s.gpa >= b.min && s.gpa < b.max).length,
  }));

  return {
    totalStudents,
    activeStudents,
    probationStudents,
    graduatedStudents,
    leaveStudents,
    averageGpa,
    attendanceRate,
    totalCourses: courses.length,
    openCourses: courses.filter((c) => c.status === 'open').length,
    totalGradeRecords: grades.length,
    totalAttendanceRecords: attendance.length,
    honorRollCount,
    departmentBreakdown,
    gpaDistribution,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats RFC-4180 CSV cells.
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export function escapeHtml(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ReportTableData {
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
}

export function buildReportTable(
  type: ReportType,
  students: Student[],
  courses: Course[],
  grades: GradeRecord[],
  attendance: AttendanceRecord[]
): ReportTableData {
  if (type === 'roster') {
    return {
      title: 'Student Enrollment Roster',
      subtitle: `${students.length} student records`,
      headers: [
        'Reg. No.',
        'Name',
        'Email',
        'Phone',
        'Department',
        'Programme',
        'Year',
        'Status',
        'Advisor',
        'CGPA',
        'Credits',
        'Enrolled',
      ],
      rows: students.map((s) => [
        s.studentCode,
        `${s.firstName} ${s.lastName}`,
        s.email,
        s.phone || '—',
        s.department,
        s.program,
        `Year ${s.yearLevel}`,
        getStatusLabel(s.status),
        s.advisor || '—',
        s.gpa.toFixed(2),
        String(s.creditsCompleted),
        s.enrollmentDate,
      ]),
    };
  }

  if (type === 'transcripts') {
    return {
      title: 'Academic Transcript Ledger',
      subtitle: `${grades.length} recorded course grades`,
      headers: [
        'Reg. No.',
        'Student Name',
        'Course Code',
        'Course Title',
        'Term',
        'Credits',
        'Score',
        'Letter Grade',
        'Grade Points',
      ],
      rows: grades.map((g) => [
        g.studentCode,
        g.studentName,
        g.courseCode,
        g.courseTitle,
        g.term,
        String(g.credits),
        g.numericScore.toFixed(1),
        g.letterGrade,
        g.gradePoints.toFixed(2),
      ]),
    };
  }

  if (type === 'courses') {
    const enrollCounts = new Map<string, number>();
    for (const g of grades) {
      enrollCounts.set(g.courseId, (enrollCounts.get(g.courseId) ?? 0) + 1);
    }
    return {
      title: 'Course Catalog & Enrollment Report',
      subtitle: `${courses.length} scheduled courses`,
      headers: [
        'Course Code',
        'Title',
        'Department',
        'Instructor',
        'Term',
        'Credits',
        'Graded Seats',
        'Capacity',
        'Schedule',
        'Status',
      ],
      rows: courses.map((c) => [
        c.courseCode,
        c.title,
        c.department,
        c.instructor,
        c.term,
        String(c.credits),
        String(enrollCounts.get(c.id) ?? 0),
        String(c.capacity),
        c.schedule || '—',
        getStatusLabel(c.status),
      ]),
    };
  }

  if (type === 'attendance') {
    return {
      title: 'Attendance Log Report',
      subtitle: `${attendance.length} session entries`,
      headers: ['Date', 'Course Code', 'Reg. No.', 'Student Name', 'Status', 'Notes'],
      rows: attendance.map((a) => [
        a.date,
        a.courseCode,
        a.studentCode,
        a.studentName,
        getStatusLabel(a.status),
        a.notes || '—',
      ]),
    };
  }

  const summary = computeCohortSummary(students, courses, grades, attendance);
  return {
    title: 'Department Cohort Summary',
    subtitle: `${summary.totalStudents} students · ${summary.averageGpa.toFixed(2)} avg CGPA · ${summary.attendanceRate.toFixed(1)}% attendance`,
    headers: ['Department', 'Students', 'Cohort Share', 'Average CGPA'],
    rows: summary.departmentBreakdown.map((d) => [
      d.department,
      String(d.count),
      `${d.share}%`,
      d.avgGpa.toFixed(2),
    ]),
  };
}

export function buildPrintableHtml(report: ReportTableData, institutionName: string, generatedAt: string): string {
  const safeTitle = escapeHtml(report.title);
  const safeSubtitle = escapeHtml(report.subtitle);
  const safeInst = escapeHtml(institutionName);
  const safeDate = escapeHtml(generatedAt);

  const ths = report.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = report.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle} — ${safeInst}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0F172A; margin: 36px; }
  header { border-bottom: 2px solid #16324F; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { font-size: 20px; margin: 0 0 4px 0; color: #16324F; }
  .meta { font-size: 12px; color: #475569; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { text-align: left; border-bottom: 1px solid #CBD5E1; padding: 8px 10px; background: #F8FAFC; font-weight: 600; color: #334155; }
  td { border-bottom: 1px solid #E2E8F0; padding: 7px 10px; font-variant-numeric: tabular-nums; }
  footer { margin-top: 24px; font-size: 11px; color: #64748B; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>${safeTitle}</h1>
      <div class="meta">${safeInst} &middot; ${safeSubtitle}</div>
    </div>
    <div class="meta">Generated ${safeDate}</div>
  </header>
  <table>
    <thead><tr>${ths}</tr></thead>
    <tbody>${trs || '<tr><td colspan="' + report.headers.length + '">No matching records.</td></tr>'}</tbody>
  </table>
  <footer>Official Registrar Extract &middot; ${safeInst}</footer>
</body>
</html>`;
}

export function capitalize(value: string): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateShort(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    active: 'Active',
    probation: 'Probation',
    leave: 'On Leave',
    graduated: 'Graduated',
    open: 'Open',
    full: 'Full',
    archived: 'Archived',
    present: 'Present',
    late: 'Late',
    absent: 'Absent',
    excused: 'Excused',
  };
  return labels[status] ?? capitalize(status);
}
