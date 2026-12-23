import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  buildCsv,
  buildPrintableHtml,
  buildReportTable,
  computeCohortSummary,
} from './src/utils/academic.ts';
import {
  validateCourseInput,
  validateStudentInput,
} from './src/utils/validation.ts';
import type {
  AttendanceRecord,
  Course,
  ExportFormat,
  GradeRecord,
  ReportType,
  Student,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const MAX_RECORDS = 500;
const ALLOWED_REPORT_TYPES: ReportType[] = ['roster', 'transcripts', 'courses', 'attendance', 'summary'];
const ALLOWED_FORMATS: ExportFormat[] = ['csv', 'json', 'html'];

function asArray<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_RECORDS) as T[];
}

function safeFilename(prefix: string, ext: string): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);
  return `srm-${cleanPrefix}-${dateStamp}.${ext}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'srm-university-registrar' });
  });

  app.post('/api/students/validate', (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ valid: false, errors: { studentCode: 'Invalid request body.' } });
      return;
    }
    const result = validateStudentInput(req.body);
    res.status(result.valid ? 200 : 400).json(result);
  });

  app.post('/api/courses/validate', (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ valid: false, errors: { courseCode: 'Invalid request body.' } });
      return;
    }
    const result = validateCourseInput(req.body);
    res.status(result.valid ? 200 : 400).json(result);
  });

  app.post('/api/reports/summary', (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const students = asArray<Student>(body.students);
    const courses = asArray<Course>(body.courses);
    const grades = asArray<GradeRecord>(body.grades);
    const attendance = asArray<AttendanceRecord>(body.attendance);

    const summary = computeCohortSummary(students, courses, grades, attendance);
    res.json({ summary, computedAt: new Date().toISOString() });
  });

  app.post('/api/reports/export', (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const reportType = body.reportType as ReportType;
    const format = body.format as ExportFormat;
    const institutionName =
      typeof body.institutionName === 'string' && body.institutionName.trim()
        ? body.institutionName.trim().slice(0, 120)
        : 'SRM Institute of Science and Technology, Kattankulathur';

    if (!ALLOWED_REPORT_TYPES.includes(reportType)) {
      res.status(400).json({ error: 'Unsupported report type.' });
      return;
    }
    if (!ALLOWED_FORMATS.includes(format)) {
      res.status(400).json({ error: 'Unsupported export format.' });
      return;
    }

    const students = asArray<Student>(body.students);
    const courses = asArray<Course>(body.courses);
    const grades = asArray<GradeRecord>(body.grades);
    const attendance = asArray<AttendanceRecord>(body.attendance);

    const table = buildReportTable(reportType, students, courses, grades, attendance);
    const generatedAt = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

    if (format === 'csv') {
      const csv = buildCsv(table.headers, table.rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFilename(reportType, 'csv')}"`
      );
      res.send(csv);
      return;
    }

    if (format === 'json') {
      const payload = {
        report: table.title,
        institution: institutionName,
        generatedAt,
        summary: computeCohortSummary(students, courses, grades, attendance),
        columns: table.headers,
        rows: table.rows.map((r) =>
          Object.fromEntries(table.headers.map((h, i) => [h, r[i] ?? '']))
        ),
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFilename(reportType, 'json')}"`
      );
      res.send(JSON.stringify(payload, null, 2));
      return;
    }

    const html = buildPrintableHtml(table, institutionName, generatedAt);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename(reportType, 'html')}"`
    );
    res.send(html);
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SRM University Registrar server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
