import { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileSpreadsheet, ShieldCheck } from 'lucide-react';

interface SignInViewProps {
  onGoogleSignIn: () => Promise<void>;
  onEnterPreview: () => void;
  authError: string | null;
  signingIn: boolean;
}

const HERO_IMAGE = '/src/assets/images/indian_campus_hero_1798023003368.jpg';

export function SignInView({
  onGoogleSignIn,
  onEnterPreview,
  authError,
  signingIn,
}: SignInViewProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col">
      <header className="w-full px-6 lg:px-10 h-16 flex items-center justify-between gap-8 border-t-2 border-t-[#B45309] border-b border-b-[#E2E5EB] bg-white">
        <span className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#16324F] whitespace-nowrap shrink-0">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path d="M12 3L4 9v12h16V9l-8-6z" stroke="#16324F" strokeWidth="1.75" strokeLinejoin="round" />
            <path d="M9 21v-6a3 3 0 0 1 6 0v6" stroke="#B45309" strokeWidth="1.75" />
          </svg>
          SRM University
        </span>
        <span className="hidden sm:inline text-sm text-[#64748B] whitespace-nowrap">
          Academic Records · Kattankulathur Campus
        </span>
        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {signingIn ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 lg:p-10">
        <div className="w-full max-w-6xl bg-white border border-[#E2E5EB] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#9A5B13] tracking-wide mb-4">
                SRMIST · Office of the Registrar, Kattankulathur
              </p>
              <h1
                className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A] leading-tight tracking-tight mb-4"
                style={{ textWrap: 'balance' }}
              >
                Student records, courses, and official reports in one ledger.
              </h1>
              <p className="text-base text-[#475569] leading-relaxed max-w-lg mb-8">
                Manage register numbers, B.Tech and honours programmes, 10-point CBCS CGPA, and
                daily attendance registers with cloud persistence and exportable university reports.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {signingIn ? 'Connecting Google account...' : 'Sign in with Google'}
                </button>
                <button
                  type="button"
                  onClick={onEnterPreview}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#16324F] bg-[#F2F5F9] rounded-md hover:bg-[#E6EDF4] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Explore sample cohort
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="mb-6 p-3.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
                >
                  {authError}
                </div>
              )}

              <p className="text-xs text-[#64748B] leading-relaxed max-w-md">
                Sign in with Google to save records to Firestore, or explore the sample cohort in
                a local browser-tab preview. Need the live university ERP?{' '}
                <a
                  href="https://sp.srmist.edu.in/srmiststudentportal/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#16324F] font-medium underline hover:text-[#1E4266]"
                >
                  Open eVarsity Student Portal
                </a>
                .
              </p>
            </div>

            <div className="mt-10 pt-6 border-t border-[#EDF0F4] grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] mb-1">
                  <CheckCircle2 className="w-4 h-4 text-[#16324F] shrink-0" aria-hidden="true" />
                  Full CRUD
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Register numbers, courses, grades, and daily attendance registers.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] mb-1">
                  <BookOpen className="w-4 h-4 text-[#16324F] shrink-0" aria-hidden="true" />
                  10-Point CGPA
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Credit-weighted UGC CBCS grades (O, A+, A, B+, B, C, P, F).
                </p>
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] mb-1">
                  <FileSpreadsheet className="w-4 h-4 text-[#16324F] shrink-0" aria-hidden="true" />
                  Server Exports
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Sanitized CSV, JSON, and printable HTML grade sheets.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative bg-[#0C1F33] min-h-[280px] lg:min-h-full">
            {!imageFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit Indian university library atrium with sandstone arches and carved teakwood jaali screens"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-10 bg-gradient-to-br from-[#0C1F33] via-[#16324F] to-[#295682]">
                <div className="text-center text-white/90">
                  <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-80" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold">SRM Institute of Science and Technology</p>
                  <p className="text-sm text-white/70">Kattankulathur · Office of Academic Records</p>
                </div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
              <p className="text-xs text-white/80 mb-1">SRMIST · Kattankulathur, Chennai</p>
              <p className="text-sm font-medium">
                Protected by Firebase Auth and owner-scoped Firestore rules.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
