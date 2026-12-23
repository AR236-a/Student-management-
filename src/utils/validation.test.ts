import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCourseInput,
  normalizeStudentInput,
  validateAttendanceInput,
  validateCourseInput,
  validateGradeInput,
  validateStudentInput,
} from './validation.ts';

test('validateStudentInput accepts valid SRM register number & 10-point CGPA and rejects invalid inputs', () => {
  const invalid = validateStudentInput({
    studentCode: 'bad code!',
    firstName: '',
    lastName: 'Kulkarni',
    email: 'not-an-email',
    phone: '',
    department: 'Computer Science & Engg.',
    program: 'B.Tech CS',
    yearLevel: 9,
    status: 'active',
    advisor: '',
    enrollmentDate: '2026/08/05',
    gpa: 10.5,
    creditsCompleted: -5,
    notes: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.studentCode);
  assert.ok(invalid.errors.firstName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.yearLevel);
  assert.ok(invalid.errors.enrollmentDate);
  assert.ok(invalid.errors.gpa);
  assert.ok(invalid.errors.creditsCompleted);

  const valid = validateStudentInput({
    studentCode: 'ra2611003010009',
    firstName: '  Diya ',
    lastName: ' Sharma ',
    email: 'DIYA.SHARMA@SRMIST.EDU.IN',
    phone: '+91 98100 54321',
    department: 'Computer Science & Engg.',
    program: 'B.Tech Computer Science',
    yearLevel: 2,
    status: 'active',
    advisor: 'Prof. Rajeshwar Iyer',
    enrollmentDate: '2026-08-05',
    gpa: 9.15,
    creditsCompleted: 48,
    notes: 'Lateral entry student.',
  });
  assert.equal(valid.valid, true);

  const normalized = normalizeStudentInput({
    studentCode: 'ra2611003010009',
    firstName: '  Diya ',
    lastName: ' Sharma ',
    email: 'DIYA.SHARMA@SRMIST.EDU.IN',
    phone: '+91 98100 54321',
    department: 'Computer Science & Engg.',
    program: 'B.Tech Computer Science',
    yearLevel: 2,
    status: 'active',
    advisor: 'Prof. Rajeshwar Iyer',
    enrollmentDate: '2026-08-05',
    gpa: 9.154,
    creditsCompleted: 48.2,
    notes: 'Lateral entry student.',
  });
  assert.equal(normalized.studentCode, 'RA2611003010009');
  assert.equal(normalized.email, 'diya.sharma@srmist.edu.in');
  assert.equal(normalized.gpa, 9.15);
});

test('validateCourseInput enforces course code pattern and ranges', () => {
  assert.equal(
    validateCourseInput({
      courseCode: 'cs301',
      title: 'A',
      department: 'CS',
      instructor: 'X',
      credits: 10,
      capacity: 0,
      term: 'M26',
      schedule: '',
      status: 'open',
    }).valid,
    false
  );

  const normalized = normalizeCourseInput({
    courseCode: ' cs-305 ',
    title: ' Operating Systems ',
    department: 'Computer Science & Engg.',
    instructor: 'Prof. Rajeshwar Iyer',
    credits: 4,
    capacity: 60,
    term: 'Odd Sem 2026',
    schedule: 'Mon/Wed 11:00',
    status: 'open',
  });
  assert.equal(normalized.courseCode, 'CS-305');
  assert.equal(validateCourseInput(normalized).valid, true);
});

test('validateGradeInput and validateAttendanceInput guard bounds', () => {
  assert.equal(
    validateGradeInput({ studentId: '', courseId: 'crs-1', term: 'Odd Sem 2026', numericScore: 105 })
      .valid,
    false
  );
  assert.equal(
    validateGradeInput({
      studentId: 'stu-1',
      courseId: 'crs-1',
      term: 'Odd Sem 2026',
      numericScore: 91,
      letterGrade: 'O',
    }).valid,
    true
  );

  assert.equal(
    validateAttendanceInput({
      studentId: 'stu-1',
      courseId: 'crs-1',
      date: '23-12-2026',
      status: 'present',
      notes: '',
    }).valid,
    false
  );
  assert.equal(
    validateAttendanceInput({
      studentId: 'stu-1',
      courseId: 'crs-1',
      date: '2026-12-23',
      status: 'excused',
      notes: 'Smart India Hackathon.',
    }).valid,
    true
  );
});
