import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSampleSrmCsvTemplate, parseStudentImportCsv } from './csvImport.ts';

test('parseStudentImportCsv parses SRM exported headers, flags duplicates and invalid rows', () => {
  const csv = [
    '\uFEFFReg. No.,Name,Email,Phone,Department,Programme,Year,Status,Advisor,CGPA,Credits,Enrolled',
    'RA2411003010001,Aarav Kulkarni,aarav.kulkarni@srmist.edu.in,+91 98401 11201,Computer Science & Engg.,B.Tech CS,Year 3,Active,Prof. Iyer,9.2,96,05/08/2024',
    'RA2611003010012,"Sharma, Kavya",kavya.sharma@srmist.edu.in,+91 98403 11220,Electronics & Comm.,B.Tech ECE,Year 1,Active,Dr. Menon,8.9,22,2026-08-03',
    'RA2611003010012,Duplicate Student,dup@srmist.edu.in,,Economics,B.A. Economics,1,Active,,7.5,20,2026-08-03',
    'BAD!,Broken Email,not-an-email,,Economics,B.A. Economics,1,Active,,11.5,20,2026-08-03',
  ].join('\r\n');

  const result = parseStudentImportCsv(csv, [{ studentCode: 'RA2411003010001' }]);
  assert.equal(result.validStudents.length, 1);
  assert.equal(result.duplicateCount, 2);
  assert.equal(result.invalidCount, 1);
  assert.equal(result.validStudents[0].studentCode, 'RA2611003010012');
  assert.equal(result.validStudents[0].enrollmentDate, '2026-08-03');
  assert.equal(result.validStudents[0].gpa, 8.9);
});

test('buildSampleSrmCsvTemplate produces valid importable rows', () => {
  const template = buildSampleSrmCsvTemplate();
  const result = parseStudentImportCsv(template, []);
  assert.equal(result.validStudents.length, 2);
  assert.equal(result.invalidCount, 0);
  assert.equal(result.duplicateCount, 0);
});
