import type { Student, StudentInput, StudentStatus } from '../types.ts';
import { DEPARTMENTS, todayIsoDate } from './academic.ts';
import { normalizeStudentInput, validateStudentInput } from './validation.ts';

export interface ParsedImportRow {
  rowNumber: number;
  rawCode: string;
  displayName: string;
  student: StudentInput | null;
  status: 'valid' | 'duplicate' | 'invalid';
  reason: string;
}

export interface CsvImportSummary {
  rows: ParsedImportRow[];
  validStudents: StudentInput[];
  duplicateCount: number;
  invalidCount: number;
}

export function parseCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

function normHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickCell(record: Record<string, string>, aliases: string[]): string {
  for (const key of aliases) {
    if (record[key] !== undefined && record[key] !== '') {
      return record[key];
    }
  }
  return '';
}

function parseStatus(raw: string): StudentStatus {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('prob')) return 'probation';
  if (lower.includes('leave')) return 'leave';
  if (lower.includes('grad')) return 'graduated';
  return 'active';
}

function parseYearLevel(raw: string): number {
  const match = /[1-6]/.exec(raw);
  if (match) return Number(match[0]);
  const num = Number(raw);
  return Number.isFinite(num) && num >= 1 && num <= 6 ? Math.round(num) : 1;
}

function normalizeDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmy) {
    const [, day, month, year] = dmy;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  return todayIsoDate();
}

export function parseStudentImportCsv(
  csvText: string,
  existingStudents: Pick<Student, 'studentCode'>[]
): CsvImportSummary {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return { rows: [], validStudents: [], duplicateCount: 0, invalidCount: 0 };
  }

  const headers = matrix[0].map(normHeader);
  const existingCodes = new Set(existingStudents.map((s) => s.studentCode.trim().toUpperCase()));
  const seenCodes = new Set<string>();

  const rows: ParsedImportRow[] = [];
  const validStudents: StudentInput[] = [];
  let duplicateCount = 0;
  let invalidCount = 0;

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) record[headers[c]] = cells[c] ?? '';
    }

    const rawCode = pickCell(record, ['regno', 'registernumber', 'rollno', 'studentcode', 'id', 'regnum']);
    const fullName = pickCell(record, ['name', 'studentname', 'fullname']);
    let firstName = pickCell(record, ['firstname', 'fname']);
    let lastName = pickCell(record, ['lastname', 'lname', 'surname']);

    if (!firstName && fullName) {
      const parts = fullName.split(/\s+/).filter(Boolean);
      firstName = parts[0] ?? '';
      lastName = parts.slice(1).join(' ') || '-';
    }

    const rawGpa = pickCell(record, ['cgpa', 'gpa', 'grade']);
    const rawCredits = pickCell(record, ['credits', 'creditscompleted', 'credit']);

    const candidate: StudentInput = normalizeStudentInput({
      studentCode: rawCode,
      firstName,
      lastName,
      email: pickCell(record, ['email', 'emailid', 'srmemail', 'mail']),
      phone: pickCell(record, ['phone', 'mobile', 'contact', 'phonenumber']),
      department: pickCell(record, ['department', 'dept', 'school']) || DEPARTMENTS[0],
      program: pickCell(record, ['programme', 'program', 'degree', 'branch']) || 'B.Tech Computer Science',
      yearLevel: parseYearLevel(pickCell(record, ['year', 'yearlevel', 'yr'])),
      status: parseStatus(pickCell(record, ['status', 'standing'])),
      advisor: pickCell(record, ['advisor', 'facultyadvisor', 'mentor']),
      enrollmentDate: normalizeDate(pickCell(record, ['enrolled', 'admissiondate', 'enrollmentdate', 'joined'])),
      gpa: rawGpa ? Number(rawGpa) : 0,
      creditsCompleted: rawCredits ? Number(rawCredits) : 0,
      notes: pickCell(record, ['notes', 'remarks']),
    });

    const displayName = `${candidate.firstName} ${candidate.lastName}`.trim() || 'Unnamed row';

    if (candidate.studentCode && (existingCodes.has(candidate.studentCode) || seenCodes.has(candidate.studentCode))) {
      duplicateCount++;
      rows.push({
        rowNumber: i + 1,
        rawCode: candidate.studentCode,
        displayName,
        student: null,
        status: 'duplicate',
        reason: existingCodes.has(candidate.studentCode)
          ? 'Already exists in ledger'
          : 'Duplicate register number in CSV',
      });
      continue;
    }

    const validation = validateStudentInput(candidate);
    if (!validation.valid) {
      invalidCount++;
      const firstErr = Object.values(validation.errors)[0] || 'Invalid student record';
      rows.push({
        rowNumber: i + 1,
        rawCode: candidate.studentCode || '—',
        displayName,
        student: null,
        status: 'invalid',
        reason: firstErr,
      });
      continue;
    }

    seenCodes.add(candidate.studentCode);
    validStudents.push(candidate);
    rows.push({
      rowNumber: i + 1,
      rawCode: candidate.studentCode,
      displayName,
      student: candidate,
      status: 'valid',
      reason: 'Ready to import',
    });
  }

  return { rows, validStudents, duplicateCount, invalidCount };
}

export function buildSampleSrmCsvTemplate(): string {
  const lines = [
    'Reg. No.,Name,Email,Phone,Department,Programme,Year,Status,Advisor,CGPA,Credits,Enrolled,Notes',
    'RA2611003010010,Diya Subramanian,diya.subramanian@srmist.edu.in,+91 98401 33410,Computer Science & Engg.,B.Tech Computer Science,1,Active,Prof. Rajeshwar Iyer,9.10,22,2026-08-03,Imported from SRM roster',
    'RA2611004010011,Arjun Nair,arjun.nair@srmist.edu.in,+91 98402 44511,Electronics & Comm.,B.Tech Electronics & Comm.,1,Active,Dr. Kavita Subramanian,8.75,20,2026-08-03,Kattankulathur campus',
  ];
  return lines.join('\r\n');
}
