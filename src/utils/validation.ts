import type {
  AttendanceInput,
  AttendanceStatus,
  CourseInput,
  CourseStatus,
  GradeInput,
  LetterGrade,
  StudentInput,
  StudentStatus,
} from '../types.ts';
import { LETTER_GRADES } from './academic.ts';

// Synchronized verbatim with firebase-blueprint.json constraints
export const STUDENT_CODE_PATTERN = /^[A-Z0-9-]+$/;
export const COURSE_CODE_PATTERN = /^[A-Z]{2,5}-[0-9]{3,4}$/;
export const ISO_DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const STUDENT_STATUSES: StudentStatus[] = ['active', 'probation', 'leave', 'graduated'];
export const COURSE_STATUSES: CourseStatus[] = ['open', 'full', 'archived'];
export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['present', 'late', 'absent', 'excused'];

export type ValidationErrors<T extends string> = Partial<Record<T, string>>;

export interface ValidationResult<T extends string> {
  valid: boolean;
  errors: ValidationErrors<T>;
}

export function validateStudentInput(
  input: Partial<StudentInput>
): ValidationResult<keyof StudentInput> {
  const errors: ValidationErrors<keyof StudentInput> = {};

  const code = (input.studentCode ?? '').trim().toUpperCase();
  if (!code || code.length < 3 || code.length > 24 || !STUDENT_CODE_PATTERN.test(code)) {
    errors.studentCode = 'Use 3–24 uppercase letters, numbers, or hyphens (e.g. RA2611003010009).';
  }

  const firstName = (input.firstName ?? '').trim();
  if (!firstName || firstName.length > 80) {
    errors.firstName = 'First name is required (max 80 characters).';
  }

  const lastName = (input.lastName ?? '').trim();
  if (!lastName || lastName.length > 80) {
    errors.lastName = 'Last name is required (max 80 characters).';
  }

  const email = (input.email ?? '').trim();
  if (!email || email.length < 5 || email.length > 160 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address (max 160 characters).';
  }

  const phone = (input.phone ?? '').trim();
  if (phone.length > 32) {
    errors.phone = 'Phone number must be 32 characters or fewer.';
  }

  const department = (input.department ?? '').trim();
  if (department.length < 2 || department.length > 80) {
    errors.department = 'Department is required (2–80 characters).';
  }

  const program = (input.program ?? '').trim();
  if (program.length < 2 || program.length > 100) {
    errors.program = 'Program name is required (2–100 characters).';
  }

  const yearLevel = Number(input.yearLevel);
  if (!Number.isInteger(yearLevel) || yearLevel < 1 || yearLevel > 6) {
    errors.yearLevel = 'Year level must be an integer between 1 and 6.';
  }

  if (!input.status || !STUDENT_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid enrollment status.';
  }

  const advisor = (input.advisor ?? '').trim();
  if (advisor.length > 100) {
    errors.advisor = 'Advisor name must be 100 characters or fewer.';
  }

  const enrollmentDate = (input.enrollmentDate ?? '').trim();
  if (!ISO_DATE_PATTERN.test(enrollmentDate)) {
    errors.enrollmentDate = 'Use YYYY-MM-DD date format.';
  }

  const gpa = Number(input.gpa);
  if (!Number.isFinite(gpa) || gpa < 0 || gpa > 10.0) {
    errors.gpa = 'CGPA must be between 0.00 and 10.00.';
  }

  const credits = Number(input.creditsCompleted);
  if (!Number.isFinite(credits) || credits < 0 || credits > 240) {
    errors.creditsCompleted = 'Credits completed must be between 0 and 240.';
  }

  const notes = (input.notes ?? '').trim();
  if (notes.length > 500) {
    errors.notes = 'Notes must be 500 characters or fewer.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function normalizeStudentInput(input: StudentInput): StudentInput {
  return {
    studentCode: input.studentCode.trim().toUpperCase(),
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    department: input.department.trim(),
    program: input.program.trim(),
    yearLevel: Math.round(Number(input.yearLevel)),
    status: input.status,
    advisor: input.advisor.trim(),
    enrollmentDate: input.enrollmentDate.trim(),
    gpa: Math.round(Number(input.gpa) * 100) / 100,
    creditsCompleted: Math.round(Number(input.creditsCompleted)),
    notes: input.notes.trim(),
  };
}

export function validateCourseInput(
  input: Partial<CourseInput>
): ValidationResult<keyof CourseInput> {
  const errors: ValidationErrors<keyof CourseInput> = {};

  const code = (input.courseCode ?? '').trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 16 || !COURSE_CODE_PATTERN.test(code)) {
    errors.courseCode = 'Use format like CS-301 or MATH-2040.';
  }

  const title = (input.title ?? '').trim();
  if (title.length < 2 || title.length > 120) {
    errors.title = 'Course title is required (2–120 characters).';
  }

  const department = (input.department ?? '').trim();
  if (department.length < 2 || department.length > 80) {
    errors.department = 'Department is required (2–80 characters).';
  }

  const instructor = (input.instructor ?? '').trim();
  if (instructor.length < 2 || instructor.length > 100) {
    errors.instructor = 'Instructor name is required (2–100 characters).';
  }

  const credits = Number(input.credits);
  if (!Number.isFinite(credits) || credits < 1 || credits > 6) {
    errors.credits = 'Credits must be between 1 and 6.';
  }

  const capacity = Number(input.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    errors.capacity = 'Capacity must be an integer between 1 and 500.';
  }

  const term = (input.term ?? '').trim();
  if (term.length < 4 || term.length > 40) {
    errors.term = 'Term is required (4–40 characters).';
  }

  const schedule = (input.schedule ?? '').trim();
  if (schedule.length > 80) {
    errors.schedule = 'Schedule must be 80 characters or fewer.';
  }

  if (!input.status || !COURSE_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid course status.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function normalizeCourseInput(input: CourseInput): CourseInput {
  return {
    courseCode: input.courseCode.trim().toUpperCase(),
    title: input.title.trim(),
    department: input.department.trim(),
    instructor: input.instructor.trim(),
    credits: Number(input.credits),
    capacity: Math.round(Number(input.capacity)),
    term: input.term.trim(),
    schedule: input.schedule.trim(),
    status: input.status,
  };
}

export function validateGradeInput(input: Partial<GradeInput>): ValidationResult<keyof GradeInput> {
  const errors: ValidationErrors<keyof GradeInput> = {};

  if (!(input.studentId ?? '').trim()) {
    errors.studentId = 'Select a student.';
  }

  if (!(input.courseId ?? '').trim()) {
    errors.courseId = 'Select a course.';
  }

  const term = (input.term ?? '').trim();
  if (term.length < 4 || term.length > 40) {
    errors.term = 'Term is required (4–40 characters).';
  }

  const score = Number(input.numericScore);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    errors.numericScore = 'Numeric score must be between 0 and 100.';
  }

  if (input.letterGrade && !LETTER_GRADES.includes(input.letterGrade as LetterGrade)) {
    errors.letterGrade = 'Select a valid letter grade.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAttendanceInput(
  input: Partial<AttendanceInput>
): ValidationResult<keyof AttendanceInput> {
  const errors: ValidationErrors<keyof AttendanceInput> = {};

  if (!(input.studentId ?? '').trim()) {
    errors.studentId = 'Select a student.';
  }

  if (!(input.courseId ?? '').trim()) {
    errors.courseId = 'Select a course.';
  }

  if (!ISO_DATE_PATTERN.test((input.date ?? '').trim())) {
    errors.date = 'Use YYYY-MM-DD date format.';
  }

  if (!input.status || !ATTENDANCE_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid attendance status.';
  }

  if ((input.notes ?? '').length > 240) {
    errors.notes = 'Notes must be 240 characters or fewer.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
