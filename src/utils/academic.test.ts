import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsv,
  buildPrintableHtml,
  buildReportTable,
  calculateAttendanceRate,
  calculateWeightedGpa,
  computeCohortSummary,
  escapeHtml,
  letterToGradePoints,
  sanitizeCsvCell,
  scoreToLetterGrade,
} from './academic.ts';
import { createSampleDataset } from './seedData.ts';

test('scoreToLetterGrade maps UGC CBCS 10-point boundaries accurately', () => {
  assert.equal(scoreToLetterGrade(95), 'O');
  assert.equal(scoreToLetterGrade(90), 'O');
  assert.equal(scoreToLetterGrade(84), 'A+');
  assert.equal(scoreToLetterGrade(72), 'A');
  assert.equal(scoreToLetterGrade(63), 'B+');
  assert.equal(scoreToLetterGrade(56), 'B');
  assert.equal(scoreToLetterGrade(51), 'C');
  assert.equal(scoreToLetterGrade(42), 'P');
  assert.equal(scoreToLetterGrade(35), 'F');
});

test('calculateWeightedGpa weights by course credits on 10-point scale', () => {
  const cgpa = calculateWeightedGpa([
    { credits: 4, gradePoints: letterToGradePoints('O') },
    { credits: 3, gradePoints: letterToGradePoints('A+') },
  ]);
  // (40 + 27) / 7 = 9.5714 -> 9.57
  assert.equal(cgpa, 9.57);
  assert.equal(calculateWeightedGpa([]), 0);
});

test('calculateAttendanceRate excludes excused and weights late at 0.75', () => {
  const rate = calculateAttendanceRate([
    { status: 'present' },
    { status: 'present' },
    { status: 'late' },
    { status: 'absent' },
    { status: 'excused' },
  ]);
  assert.equal(rate, 68.8);
});

test('sanitizeCsvCell neutralizes spreadsheet formula injection and quotes commas', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(sanitizeCsvCell('Kulkarni, Aarav'), '"Kulkarni, Aarav"');
  assert.equal(sanitizeCsvCell('Say "Hi"'), '"Say ""Hi"""');
  assert.equal(sanitizeCsvCell('Regular text'), 'Regular text');
});

test('buildCsv outputs RFC-4180 CRLF lines', () => {
  const csv = buildCsv(['Name', 'Note'], [['Aarav', '=1+1']]);
  assert.equal(csv, "Name,Note\r\nAarav,'=1+1");
});

test('escapeHtml prevents markup injection in printable reports', () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
  );
  const html = buildPrintableHtml(
    {
      title: 'Roster <Test>',
      subtitle: '1 record',
      headers: ['Name'],
      rows: [['<img src=x onerror=alert(1)>']],
    },
    'SRM Institute of Science and Technology, Kattankulathur',
    '2026-12-23'
  );
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x'));
});

test('computeCohortSummary computes 10-point CGPA breakdowns on Indian sample dataset', () => {
  const { students, courses, grades, attendance } = createSampleDataset('test-owner');
  const summary = computeCohortSummary(students, courses, grades, attendance);
  assert.equal(summary.totalStudents, 8);
  assert.equal(summary.activeStudents, 5);
  assert.equal(summary.probationStudents, 1);
  assert.equal(summary.graduatedStudents, 1);
  assert.equal(summary.leaveStudents, 1);
  assert.equal(summary.totalCourses, 5);
  assert.equal(summary.honorRollCount, 5);
  assert.ok(summary.averageGpa > 8.0 && summary.averageGpa < 10.0);
  assert.ok(summary.departmentBreakdown.length >= 4);

  const report = buildReportTable('roster', students, courses, grades, attendance);
  assert.equal(report.rows.length, 8);
  assert.equal(report.headers[0], 'Reg. No.');
});
