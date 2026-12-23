export type StudentStatus = 'active' | 'probation' | 'leave' | 'graduated';
export type CourseStatus = 'open' | 'full' | 'archived';
export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';
export type LetterGrade = 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'P' | 'F';
export type UserRole = 'staff' | 'admin';
export type AppSection =
  | 'overview'
  | 'students'
  | 'courses'
  | 'grades'
  | 'attendance'
  | 'reports'
  | 'portal';
export type ReportType = 'roster' | 'transcripts' | 'courses' | 'attendance' | 'summary';
export type ExportFormat = 'csv' | 'json' | 'html';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  institution: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  program: string;
  yearLevel: number;
  status: StudentStatus;
  advisor: string;
  enrollmentDate: string;
  gpa: number;
  creditsCompleted: number;
  notes: string;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export type StudentInput = Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface Course {
  id: string;
  courseCode: string;
  title: string;
  department: string;
  instructor: string;
  credits: number;
  capacity: number;
  term: string;
  schedule: string;
  status: CourseStatus;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export type CourseInput = Omit<Course, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  term: string;
  credits: number;
  letterGrade: LetterGrade;
  numericScore: number;
  gradePoints: number;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GradeInput {
  studentId: string;
  courseId: string;
  term: string;
  numericScore: number;
  letterGrade?: LetterGrade;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  courseId: string;
  courseCode: string;
  date: string;
  status: AttendanceStatus;
  notes: string;
  ownerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceInput {
  studentId: string;
  courseId: string;
  date: string;
  status: AttendanceStatus;
  notes: string;
}

export interface CohortSummary {
  totalStudents: number;
  activeStudents: number;
  probationStudents: number;
  graduatedStudents: number;
  leaveStudents: number;
  averageGpa: number;
  attendanceRate: number;
  totalCourses: number;
  openCourses: number;
  totalGradeRecords: number;
  totalAttendanceRecords: number;
  honorRollCount: number;
  departmentBreakdown: Array<{
    department: string;
    count: number;
    avgGpa: number;
    share: number;
  }>;
  gpaDistribution: Array<{
    band: string;
    count: number;
  }>;
}
