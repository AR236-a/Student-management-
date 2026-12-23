import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  GraduationCap,
  KeyRound,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { Student, StudentInput, UserProfile } from '../types.ts';
import {
  buildSampleSrmCsvTemplate,
  parseStudentImportCsv,
  type CsvImportSummary,
} from '../utils/csvImport.ts';

interface SrmPortalViewProps {
  students: Student[];
  profile: UserProfile | null;
  isPreviewMode: boolean;
  onImportStudents: (rows: StudentInput[]) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
}

const SRM_PORTALS = [
  {
    id: 'evarsity',
    name: 'eVarsity Student Portal',
    host: 'sp.srmist.edu.in',
    url: 'https://sp.srmist.edu.in/srmiststudentportal/',
    description:
      'Official student dashboard for attendance, timetables, internal marks, hostel, transport, and exam results.',
    note: 'Sign in using your @srmist.edu.in Google account.',
    icon: GraduationCap,
  },
  {
    id: 'academia',
    name: 'SRM Academia',
    host: 'academia.srmist.edu.in',
    url: 'https://academia.srmist.edu.in/',
    description:
      'Course plans, day-order schedules, academic calendar, feedback forms, and unified timetable.',
    note: 'Use your institutional SRM NetID credentials directly on SRM’s site.',
    icon: Globe,
  },
  {
    id: 'feekart',
    name: 'Feekart Fee Portal',
    host: 'feekart.srmist.edu.in',
    url: 'https://feekart.srmist.edu.in/',
    description:
      'Pay tuition, hostel, transport, and examination fees securely using your Register Number.',
    note: 'Copy a student Register Number below for quick reference.',
    icon: CreditCard,
  },
  {
    id: 'ssp',
    name: 'Self Service Password (SSP)',
    host: 'ssp.srmist.edu.in',
    url: 'https://ssp.srmist.edu.in/',
    description:
      'Reset, unlock, or recover your SRM NetID and official university Google account password.',
    note: 'Managed directly by SRM ITKM.',
    icon: KeyRound,
  },
  {
    id: 'website',
    name: 'SRMIST Official Website',
    host: 'www.srmist.edu.in',
    url: 'https://www.srmist.edu.in/',
    description:
      'University circulars, academic regulations, department handbooks, and Kattankulathur campus notices.',
    note: 'Public university site.',
    icon: ShieldCheck,
  },
];

export function SrmPortalView({
  students,
  profile,
  isPreviewMode,
  onImportStudents,
  onGoogleSignIn,
}: SrmPortalViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importSummary, setImportSummary] = useState<CsvImportSummary | null>(null);
  const [importFilename, setImportFilename] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [lookupQuery, setLookupQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isSrmEmail = Boolean(profile?.email?.toLowerCase().endsWith('@srmist.edu.in'));

  const filteredLookup = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    const list = q
      ? students.filter(
          (s) =>
            s.studentCode.toLowerCase().includes(q) ||
            `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q)
        )
      : students;
    return list.slice(0, 6);
  }, [students, lookupQuery]);

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportFeedback(null);
    if (file.size > 2 * 1024 * 1024) {
      setImportFeedback({ kind: 'err', text: 'CSV file must be smaller than 2 MB.' });
      return;
    }
    try {
      const text = await file.text();
      const summary = parseStudentImportCsv(text, students);
      if (summary.rows.length === 0) {
        setImportSummary(null);
        setImportFeedback({
          kind: 'err',
          text: 'No student rows found. Download the sample SRM CSV template to check column headers.',
        });
        return;
      }
      setImportFilename(file.name);
      setImportSummary(summary);
    } catch {
      setImportFeedback({ kind: 'err', text: 'Unable to read the selected CSV file.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleDownloadTemplate() {
    const csv = buildSampleSrmCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'srm-student-import-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmImport() {
    if (!importSummary || importSummary.validStudents.length === 0) return;
    setImporting(true);
    setImportFeedback(null);
    try {
      const count = importSummary.validStudents.length;
      await onImportStudents(importSummary.validStudents);
      setImportFeedback({
        kind: 'ok',
        text: `Imported ${count} ${count === 1 ? 'student' : 'students'} from ${importFilename}.`,
      });
      setImportSummary(null);
      setImportFilename('');
    } catch (err) {
      setImportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to import students.',
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E5EB] rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#9A5B13]">
            SRM Institute of Science and Technology · Kattankulathur
          </p>
          <h2 className="font-display text-lg font-semibold text-[#0F172A]">
            Official SRM Portal Directory &amp; CSV Sync
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Launch official SRMIST services directly, copy student Register Numbers for quick lookup,
            or import exported CSV rosters into this ledger. Because SRM does not publish an open
            login API, this workspace never asks for or stores SRM passwords.
          </p>
        </div>

        <div className="bg-[#F7F8FA] border border-[#E2E5EB] rounded-md px-4 py-3 text-xs shrink-0 space-y-1 min-w-[240px]">
          <p className="text-[#64748B]">Signed-in account</p>
          <p className="font-medium text-[#0F172A] truncate">
            {isPreviewMode ? 'Local sandbox preview' : profile?.email || 'Not signed in'}
          </p>
          <p className={isSrmEmail ? 'text-[#065F46]' : 'text-[#64748B]'}>
            {isPreviewMode
              ? 'Sign in with @srmist.edu.in to match campus SSO.'
              : isSrmEmail
              ? 'Verified @srmist.edu.in domain'
              : 'Standard Google account (portal links open externally)'}
          </p>
          {isPreviewMode && (
            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="mt-1 font-medium text-[#16324F] underline cursor-pointer"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="srm-portals-heading">
        <div className="flex items-baseline justify-between mb-3">
          <h2 id="srm-portals-heading" className="font-display text-base font-semibold text-[#0F172A]">
            Official University Portals
          </h2>
          <span className="text-xs text-[#64748B]">Opens in a new tab</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {SRM_PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <a
                key={portal.id}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white border border-[#E2E5EB] rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-[#16324F]/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-[#16324F]">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[#0F172A] group-hover:text-[#16324F]">
                        {portal.name}
                      </span>
                    </div>
                    <ExternalLink
                      className="w-4 h-4 text-[#94A3B8] group-hover:text-[#16324F] shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs font-mono text-[#64748B]">{portal.host}</p>
                  <p className="text-sm text-[#475569] leading-relaxed">{portal.description}</p>
                </div>
                <p className="text-xs text-[#64748B] pt-3 border-t border-[#EDF0F4]">{portal.note}</p>
              </a>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="csv-import-heading"
          className="lg:col-span-7 bg-white border border-[#E2E5EB] rounded-lg p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h2 id="csv-import-heading" className="font-display text-base font-semibold text-[#0F172A]">
                Import Student Roster from CSV
              </h2>
              <p className="text-sm text-[#64748B] mt-1">
                Bring exported spreadsheets into this ledger with automatic validation and duplicate
                Register Number detection.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#16324F] bg-[#F2F5F9] rounded-md hover:bg-[#E6EDF4] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              CSV Template
            </button>
          </div>

          <div className="border border-dashed border-[#CBD5E1] rounded-md bg-[#F7F8FA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#0F172A]">Upload a CSV file</p>
              <p className="text-xs text-[#64748B]">
                Supports Reg. No., Name, Email, Phone, Department, Programme, Year, CGPA, and Credits.
              </p>
            </div>
            <div className="shrink-0">
              <input
                ref={fileInputRef}
                id="srm-csv-upload"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileSelect}
                className="sr-only"
              />
              <label
                htmlFor="srm-csv-upload"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Choose CSV
              </label>
            </div>
          </div>

          {importFeedback && (
            <div
              role="status"
              className={`p-3 text-sm rounded-md border ${
                importFeedback.kind === 'ok'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {importFeedback.text}
            </div>
          )}

          {importSummary && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <span>
                  <strong className="text-[#0F172A]">{importFilename}</strong> ·{' '}
                  <span className="tabular-nums">{importSummary.validStudents.length}</span> ready ·{' '}
                  <span className="tabular-nums">{importSummary.duplicateCount}</span> duplicates ·{' '}
                  <span className="tabular-nums">{importSummary.invalidCount}</span> invalid
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setImportSummary(null);
                    setImportFilename('');
                  }}
                  className="text-[#64748B] hover:text-[#0F172A] underline cursor-pointer"
                >
                  Clear preview
                </button>
              </div>

              <div className="border border-[#E2E5EB] rounded-md overflow-x-auto max-h-60">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F7F8FA] border-b border-[#E2E5EB] sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-[11px] font-semibold text-[#64748B]">Row</th>
                      <th className="px-3 py-2 text-[11px] font-semibold text-[#64748B]">Reg. No.</th>
                      <th className="px-3 py-2 text-[11px] font-semibold text-[#64748B]">Name</th>
                      <th className="px-3 py-2 text-[11px] font-semibold text-[#64748B]">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF0F4]">
                    {importSummary.rows.map((r) => (
                      <tr key={r.rowNumber} className="text-xs">
                        <td className="px-3 py-2 font-mono tabular-nums text-[#64748B]">
                          {r.rowNumber}
                        </td>
                        <td className="px-3 py-2 font-mono text-[#0F172A] whitespace-nowrap">
                          {r.rawCode}
                        </td>
                        <td className="px-3 py-2 text-[#0F172A]">{r.displayName}</td>
                        <td
                          className={`px-3 py-2 ${
                            r.status === 'valid'
                              ? 'text-[#065F46]'
                              : r.status === 'duplicate'
                              ? 'text-[#92400E]'
                              : 'text-[#991B1B]'
                          }`}
                        >
                          {r.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={importing || importSummary.validStudents.length === 0}
                  onClick={() => void handleConfirmImport()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {importing
                    ? 'Importing...'
                    : `Import ${importSummary.validStudents.length} ${
                        importSummary.validStudents.length === 1 ? 'Student' : 'Students'
                      }`}
                </button>
              </div>
            </div>
          )}
        </section>

        <section
          aria-labelledby="quick-lookup-heading"
          className="lg:col-span-5 bg-white border border-[#E2E5EB] rounded-lg p-6 space-y-4"
        >
          <div>
            <h2
              id="quick-lookup-heading"
              className="font-display text-base font-semibold text-[#0F172A]"
            >
              Quick Register Number Copy
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Copy a student&apos;s Register Number or email to paste directly into Feekart or eVarsity.
            </p>
          </div>

          <div className="relative">
            <label htmlFor="srm-lookup" className="sr-only">
              Search students by name or register number
            </label>
            <Search
              className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="srm-lookup"
              type="search"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Search name, RA number, or email..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:border-[#16324F]"
            />
          </div>

          {filteredLookup.length === 0 ? (
            <p className="text-sm text-[#64748B] py-4 text-center">
              No matching student records found.
            </p>
          ) : (
            <ul className="divide-y divide-[#EDF0F4]">
              {filteredLookup.map((s) => (
                <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {s.firstName} {s.lastName}
                    </p>
                    <p className="text-xs font-mono text-[#64748B] truncate">{s.studentCode}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy(`code-${s.id}`, s.studentCode)}
                      aria-label={`Copy Register Number for ${s.firstName} ${s.lastName}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#16324F] bg-[#F2F5F9] rounded-md hover:bg-[#E6EDF4] transition-colors cursor-pointer"
                    >
                      {copiedKey === `code-${s.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#065F46]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Reg. No.
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(`email-${s.id}`, s.email)}
                      aria-label={`Copy email for ${s.firstName} ${s.lastName}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] border border-[#E2E5EB] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      {copiedKey === `email-${s.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#065F46]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Email
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
