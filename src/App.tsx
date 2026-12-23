import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Menu, Plus, RefreshCw } from 'lucide-react';
import { AttendanceView } from './components/AttendanceView.tsx';
import { CoursesView } from './components/CoursesView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GradesView } from './components/GradesView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SignInView } from './components/SignInView.tsx';
import { SrmPortalView } from './components/SrmPortalView.tsx';
import { StudentsView } from './components/StudentsView.tsx';
import { auth, googleProvider, reconnectFirestore, testConnection } from './lib/firebase.ts';
import {
  createAttendanceDoc,
  createCourseDoc,
  createGradeDoc,
  createStudentDoc,
  deleteAttendanceDoc,
  deleteCourseDoc,
  deleteGradeDoc,
  deleteStudentDoc,
  ensureUserProfile,
  loadAllWorkspaceData,
  seedSampleCohortFirestore,
  updateAttendanceDoc,
  updateCourseDoc,
  updateGradeDoc,
  updateStudentDoc,
  updateStudentGpaDoc,
} from './lib/repository.ts';
import type {
  AppSection,
  AttendanceInput,
  AttendanceRecord,
  AttendanceStatus,
  Course,
  CourseInput,
  GradeRecord,
  LetterGrade,
  Student,
  StudentInput,
  UserProfile,
} from './types.ts';
import { calculateWeightedGpa, computeCohortSummary } from './utils/academic.ts';
import { createSampleDataset } from './utils/seedData.ts';

const SECTION_META: Record<AppSection, { title: string; cta: string | null }> = {
  overview: { title: 'Overview', cta: 'Add Student' },
  students: { title: 'Students', cta: 'Add Student' },
  courses: { title: 'Courses', cta: 'Add Course' },
  grades: { title: 'Grades', cta: 'Record Grade' },
  attendance: { title: 'Attendance', cta: 'Log Attendance' },
  reports: { title: 'Reports', cta: null },
  portal: { title: 'SRM Portal', cta: null },
};

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatDataError(raw: string): { message: string; isOffline: boolean } {
  let detail = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      detail = parsed.error;
    }
  } catch {
    // Use raw message
  }
  const lower = detail.toLowerCase();
  if (
    lower.includes('the client is offline') ||
    lower.includes('could not reach cloud firestore backend') ||
    lower.includes('unavailable')
  ) {
    return {
      isOffline: true,
      message:
        'Could not reach Cloud Firestore right now. Check your internet connection, VPN, or firewall and retry — or explore the sample cohort locally.',
    };
  }
  return { isOffline: false, message: detail };
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [hasSeeded, setHasSeeded] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionSignals, setActionSignals] = useState({
    students: 0,
    courses: 0,
    grades: 0,
    attendance: 0,
  });

  const syncWorkspace = useCallback(async (nextUser: User, retryNetwork = false) => {
    setIsPreviewMode(false);
    setLoadingData(true);
    setDataError(null);
    try {
      if (retryNetwork) {
        await reconnectFirestore();
      }
      const prof = await ensureUserProfile(
        nextUser.uid,
        nextUser.email || '',
        nextUser.displayName || 'Registrar Staff'
      );
      setProfile(prof);
      const data = await loadAllWorkspaceData(nextUser.uid, prof.role === 'admin');
      setStudents(data.students);
      setCourses(data.courses);
      setGrades(data.grades);
      setAttendance(data.attendance);
      setHasSeeded(data.hasSeeded);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load workspace records.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await syncWorkspace(nextUser);
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [syncWorkspace]);

  const summary = useMemo(
    () => computeCohortSummary(students, courses, grades, attendance),
    [students, courses, grades, attendance]
  );

  const enterPreview = useCallback(() => {
    const sample = createSampleDataset('preview-local');
    setStudents(sample.students);
    setCourses(sample.courses);
    setGrades(sample.grades);
    setAttendance(sample.attendance);
    setHasSeeded(true);
    setIsPreviewMode(true);
    setDataError(null);
    setActiveSection('overview');
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(null);
      } else {
        setAuthError(
          err instanceof Error
            ? err.message.replace(/^Firebase:\s*/, '')
            : 'Unable to sign in with Google. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (isPreviewMode) {
      setIsPreviewMode(false);
      setStudents([]);
      setCourses([]);
      setGrades([]);
      setAttendance([]);
      return;
    }
    await signOut(auth);
    setStudents([]);
    setCourses([]);
    setGrades([]);
    setAttendance([]);
    setHasSeeded(false);
  }, [isPreviewMode]);

  const handleLoadSampleCohort = useCallback(async () => {
    if (!user || isPreviewMode) return;
    setSeeding(true);
    setDataError(null);
    try {
      await seedSampleCohortFirestore(user.uid);
      const data = await loadAllWorkspaceData(user.uid, profile?.role === 'admin');
      setStudents(data.students);
      setCourses(data.courses);
      setGrades(data.grades);
      setAttendance(data.attendance);
      setHasSeeded(true);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load sample cohort.');
    } finally {
      setSeeding(false);
    }
  }, [user, profile, isPreviewMode]);

  // ---------- Student CRUD ----------
  const handleCreateStudent = useCallback(
    async (input: StudentInput) => {
      if (isPreviewMode || !user) {
        const now = new Date().toISOString();
        setStudents((prev) => [
          { ...input, id: makeLocalId('stu'), ownerId: 'preview-local', createdAt: now, updatedAt: now },
          ...prev,
        ]);
        return;
      }
      const created = await createStudentDoc(user.uid, input);
      setStudents((prev) => [created, ...prev]);
    },
    [user, isPreviewMode]
  );

  const handleImportStudents = useCallback(
    async (rows: StudentInput[]) => {
      if (rows.length === 0) return;
      if (isPreviewMode || !user) {
        const now = new Date().toISOString();
        const created = rows.map((row, idx) => ({
          ...row,
          id: `${makeLocalId('stu')}-${idx}`,
          ownerId: 'preview-local',
          createdAt: now,
          updatedAt: now,
        }));
        setStudents((prev) => [...created, ...prev]);
        return;
      }
      const createdDocs: Student[] = [];
      for (const row of rows) {
        const docItem = await createStudentDoc(user.uid, row);
        createdDocs.push(docItem);
      }
      setStudents((prev) => [...createdDocs, ...prev]);
    },
    [user, isPreviewMode]
  );

  const handleUpdateStudent = useCallback(
    async (id: string, input: StudentInput) => {
      if (!isPreviewMode && user) {
        await updateStudentDoc(id, input);
      }
      setStudents((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...input, updatedAt: new Date().toISOString() } : s))
      );
    },
    [user, isPreviewMode]
  );

  const handleDeleteStudent = useCallback(
    async (id: string) => {
      if (!isPreviewMode && user) {
        await deleteStudentDoc(id);
      }
      setStudents((prev) => prev.filter((s) => s.id !== id));
    },
    [user, isPreviewMode]
  );

  const handleBulkDeleteStudents = useCallback(
    async (ids: string[]) => {
      if (!isPreviewMode && user) {
        await Promise.all(ids.map((id) => deleteStudentDoc(id)));
      }
      const idSet = new Set(ids);
      setStudents((prev) => prev.filter((s) => !idSet.has(s.id)));
    },
    [user, isPreviewMode]
  );

  // ---------- Course CRUD ----------
  const handleCreateCourse = useCallback(
    async (input: CourseInput) => {
      if (isPreviewMode || !user) {
        const now = new Date().toISOString();
        setCourses((prev) => [
          ...prev,
          { ...input, id: makeLocalId('crs'), ownerId: 'preview-local', createdAt: now, updatedAt: now },
        ]);
        return;
      }
      const created = await createCourseDoc(user.uid, input);
      setCourses((prev) => [...prev, created]);
    },
    [user, isPreviewMode]
  );

  const handleUpdateCourse = useCallback(
    async (id: string, input: CourseInput) => {
      if (!isPreviewMode && user) {
        await updateCourseDoc(id, input);
      }
      setCourses((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...input, updatedAt: new Date().toISOString() } : c))
      );
    },
    [user, isPreviewMode]
  );

  const handleDeleteCourse = useCallback(
    async (id: string) => {
      if (!isPreviewMode && user) {
        await deleteCourseDoc(id);
      }
      setCourses((prev) => prev.filter((c) => c.id !== id));
    },
    [user, isPreviewMode]
  );

  // ---------- Grade CRUD + GPA Sync ----------
  const syncStudentGpa = useCallback(
    async (targetStudentId: string, nextGrades: GradeRecord[]) => {
      const stuGrades = nextGrades.filter((g) => g.studentId === targetStudentId);
      if (stuGrades.length === 0) return;
      const newGpa = calculateWeightedGpa(stuGrades);
      if (!isPreviewMode && user) {
        await updateStudentGpaDoc(targetStudentId, newGpa);
      }
      setStudents((prev) => prev.map((s) => (s.id === targetStudentId ? { ...s, gpa: newGpa } : s)));
    },
    [user, isPreviewMode]
  );

  const handleCreateGrade = useCallback(
    async (payload: {
      studentId: string;
      courseId: string;
      term: string;
      numericScore: number;
      letterGrade: LetterGrade;
      gradePoints: number;
    }) => {
      const stu = students.find((s) => s.id === payload.studentId);
      const crs = courses.find((c) => c.id === payload.courseId);
      if (!stu || !crs) throw new Error('Selected student or course was not found.');

      const recordPayload = {
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        studentCode: stu.studentCode,
        courseId: crs.id,
        courseCode: crs.courseCode,
        courseTitle: crs.title,
        term: payload.term,
        credits: crs.credits,
        letterGrade: payload.letterGrade,
        numericScore: payload.numericScore,
        gradePoints: payload.gradePoints,
      };

      let created: GradeRecord;
      if (isPreviewMode || !user) {
        const now = new Date().toISOString();
        created = {
          ...recordPayload,
          id: makeLocalId('grd'),
          ownerId: 'preview-local',
          createdAt: now,
          updatedAt: now,
        };
      } else {
        created = await createGradeDoc(user.uid, recordPayload);
      }

      const nextGrades = [created, ...grades];
      setGrades(nextGrades);
      await syncStudentGpa(stu.id, nextGrades);
    },
    [students, courses, grades, user, isPreviewMode, syncStudentGpa]
  );

  const handleUpdateGrade = useCallback(
    async (
      id: string,
      payload: { term: string; numericScore: number; letterGrade: LetterGrade; gradePoints: number }
    ) => {
      const target = grades.find((g) => g.id === id);
      if (!target) return;
      if (!isPreviewMode && user) {
        await updateGradeDoc(id, { ...payload, credits: target.credits });
      }
      const nextGrades = grades.map((g) =>
        g.id === id ? { ...g, ...payload, updatedAt: new Date().toISOString() } : g
      );
      setGrades(nextGrades);
      await syncStudentGpa(target.studentId, nextGrades);
    },
    [grades, user, isPreviewMode, syncStudentGpa]
  );

  const handleDeleteGrade = useCallback(
    async (id: string) => {
      const target = grades.find((g) => g.id === id);
      if (!isPreviewMode && user) {
        await deleteGradeDoc(id);
      }
      const nextGrades = grades.filter((g) => g.id !== id);
      setGrades(nextGrades);
      if (target) {
        await syncStudentGpa(target.studentId, nextGrades);
      }
    },
    [grades, user, isPreviewMode, syncStudentGpa]
  );

  // ---------- Attendance CRUD ----------
  const handleCreateAttendance = useCallback(
    async (input: AttendanceInput) => {
      const stu = students.find((s) => s.id === input.studentId);
      const crs = courses.find((c) => c.id === input.courseId);
      if (!stu || !crs) throw new Error('Selected student or course was not found.');

      if (isPreviewMode || !user) {
        const now = new Date().toISOString();
        const created: AttendanceRecord = {
          id: makeLocalId('att'),
          studentId: stu.id,
          studentName: `${stu.firstName} ${stu.lastName}`,
          studentCode: stu.studentCode,
          courseId: crs.id,
          courseCode: crs.courseCode,
          date: input.date,
          status: input.status,
          notes: input.notes.trim(),
          ownerId: 'preview-local',
          createdAt: now,
          updatedAt: now,
        };
        setAttendance((prev) => [created, ...prev]);
        return;
      }

      const created = await createAttendanceDoc(user.uid, stu, crs, input);
      setAttendance((prev) => [created, ...prev]);
    },
    [students, courses, user, isPreviewMode]
  );

  const handleUpdateAttendance = useCallback(
    async (id: string, status: AttendanceStatus, notes: string) => {
      if (!isPreviewMode && user) {
        await updateAttendanceDoc(id, { status, notes });
      }
      setAttendance((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status, notes, updatedAt: new Date().toISOString() } : a))
      );
    },
    [user, isPreviewMode]
  );

  const handleDeleteAttendance = useCallback(
    async (id: string) => {
      if (!isPreviewMode && user) {
        await deleteAttendanceDoc(id);
      }
      setAttendance((prev) => prev.filter((a) => a.id !== id));
    },
    [user, isPreviewMode]
  );

  function triggerPrimaryAction() {
    if (activeSection === 'overview' || activeSection === 'students') {
      setActiveSection('students');
      setActionSignals((s) => ({ ...s, students: s.students + 1 }));
    } else if (activeSection === 'courses') {
      setActionSignals((s) => ({ ...s, courses: s.courses + 1 }));
    } else if (activeSection === 'grades') {
      setActionSignals((s) => ({ ...s, grades: s.grades + 1 }));
    } else if (activeSection === 'attendance') {
      setActionSignals((s) => ({ ...s, attendance: s.attendance + 1 }));
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA]">
        <p className="text-sm text-[#64748B]">Loading SRM University Portal...</p>
      </div>
    );
  }

  if (!user && !isPreviewMode) {
    return (
      <SignInView
        onGoogleSignIn={handleGoogleSignIn}
        onEnterPreview={enterPreview}
        authError={authError}
        signingIn={signingIn}
      />
    );
  }

  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen flex bg-[#F7F8FA]">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isPreviewMode={isPreviewMode}
        profile={profile}
        onSignOut={handleSignOut}
        onGoogleSignIn={handleGoogleSignIn}
        counts={{ students: students.length, courses: courses.length }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-t-2 border-t-[#B45309] border-b border-b-[#E2E5EB] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-[#475569] hover:text-[#0F172A] rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap">SRM University</span>
              <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">/</span>
              <h1 className="font-display text-base font-semibold text-[#0F172A] truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {meta.cta && (
              <button
                type="button"
                onClick={triggerPrimaryAction}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                {meta.cta}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {isPreviewMode && (
            <div className="mb-5 px-4 py-2.5 bg-[#F2F5F9] border border-[#D4DFEC] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#16324F] no-print">
              <span>
                Previewing sample cohort locally. Changes reset when you close this tab unless you
                sign in with Google.
              </span>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="font-semibold underline whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {dataError && (() => {
            const formatted = formatDataError(dataError);
            return (
              <div
                role="alert"
                className="mb-5 p-4 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <span>{formatted.message}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {user && !isPreviewMode && (
                    <button
                      type="button"
                      onClick={() => void syncWorkspace(user, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Retry connection
                    </button>
                  )}
                  {formatted.isOffline && (
                    <button
                      type="button"
                      onClick={enterPreview}
                      className="px-3 py-1.5 text-xs font-medium text-[#16324F] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Explore sample cohort
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {loadingData ? (
            <div className="space-y-4">
              <div className="h-28 bg-white border border-[#E2E5EB] rounded-lg animate-pulse" />
              <div className="h-64 bg-white border border-[#E2E5EB] rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewView
                  summary={summary}
                  students={students}
                  courses={courses}
                  grades={grades}
                  attendance={attendance}
                  hasSeeded={hasSeeded}
                  isPreviewMode={isPreviewMode}
                  seeding={seeding}
                  onLoadSampleCohort={handleLoadSampleCohort}
                  onNavigate={setActiveSection}
                  onOpenNewStudent={triggerPrimaryAction}
                />
              )}

              {activeSection === 'students' && (
                <StudentsView
                  students={students}
                  grades={grades}
                  attendance={attendance}
                  openNewSignal={actionSignals.students}
                  onCreateStudent={handleCreateStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onBulkDeleteStudents={handleBulkDeleteStudents}
                />
              )}

              {activeSection === 'courses' && (
                <CoursesView
                  courses={courses}
                  grades={grades}
                  openNewSignal={actionSignals.courses}
                  onCreateCourse={handleCreateCourse}
                  onUpdateCourse={handleUpdateCourse}
                  onDeleteCourse={handleDeleteCourse}
                />
              )}

              {activeSection === 'grades' && (
                <GradesView
                  grades={grades}
                  students={students}
                  courses={courses}
                  openNewSignal={actionSignals.grades}
                  onCreateGrade={handleCreateGrade}
                  onUpdateGrade={handleUpdateGrade}
                  onDeleteGrade={handleDeleteGrade}
                />
              )}

              {activeSection === 'attendance' && (
                <AttendanceView
                  attendance={attendance}
                  students={students}
                  courses={courses}
                  openNewSignal={actionSignals.attendance}
                  onCreateAttendance={handleCreateAttendance}
                  onUpdateAttendance={handleUpdateAttendance}
                  onDeleteAttendance={handleDeleteAttendance}
                />
              )}

              {activeSection === 'reports' && (
                <ReportsView
                  students={students}
                  courses={courses}
                  grades={grades}
                  attendance={attendance}
                  institutionName={profile?.institution || 'SRM Institute of Science and Technology, Kattankulathur'}
                />
              )}

              {activeSection === 'portal' && (
                <SrmPortalView
                  students={students}
                  profile={profile}
                  isPreviewMode={isPreviewMode}
                  onImportStudents={handleImportStudents}
                  onGoogleSignIn={handleGoogleSignIn}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
