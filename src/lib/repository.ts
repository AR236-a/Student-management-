import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AttendanceInput,
  AttendanceRecord,
  Course,
  CourseInput,
  GradeRecord,
  LetterGrade,
  Student,
  StudentInput,
  UserProfile,
} from '../types.ts';
import { createSampleDataset, SEED_VERSION } from '../utils/seedData.ts';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  reconnectFirestore,
} from './firebase.ts';

async function withOfflineRetry<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (!isOfflineFirestoreError(error)) {
      throw error;
    }
    await reconnectFirestore();
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return await task();
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const adminRef = doc(db, 'admins', uid);

  const isBootstrapAdmin = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  let step: OperationType = OperationType.GET;
  try {
    const existingSnap = await withOfflineRetry(() => getDoc(userRef));
    if (existingSnap.exists()) {
      const data = existingSnap.data();
      if (isBootstrapAdmin) {
        try {
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid,
              email,
              createdAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-fatal if admin marker cannot be created (e.g. unverified)
        }
      }
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        institution: data.institution,
        role: data.role,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }

    const role = isBootstrapAdmin ? 'admin' : 'staff';
    const profilePayload = {
      uid,
      email,
      displayName: (displayName || email.split('@')[0] || 'Registrar Staff').slice(0, 120),
      institution: 'SRM Institute of Science and Technology, Kattankulathur',
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    step = OperationType.WRITE;
    await withOfflineRetry(() => setDoc(userRef, profilePayload));

    if (isBootstrapAdmin) {
      await setDoc(adminRef, {
        uid,
        email,
        createdAt: serverTimestamp(),
      });
    }

    return {
      uid,
      email,
      displayName: profilePayload.displayName,
      institution: profilePayload.institution,
      role,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, step, path);
  }
}

export async function loadAllWorkspaceData(
  uid: string,
  isAdmin: boolean
): Promise<{
  students: Student[];
  courses: Course[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  hasSeeded: boolean;
}> {
  const buildQuery = (colName: string, cap: number) => {
    const colRef = collection(db, colName);
    if (isAdmin) {
      return query(colRef, limit(cap));
    }
    return query(colRef, where('ownerId', '==', uid), limit(cap));
  };

  let students: Student[] = [];
  let courses: Course[] = [];
  let grades: GradeRecord[] = [];
  let attendance: AttendanceRecord[] = [];
  let hasSeeded = false;

  try {
    const [stuSnap, crsSnap, grdSnap, attSnap] = await withOfflineRetry(() =>
      Promise.all([
        getDocs(buildQuery('students', 200)),
        getDocs(buildQuery('courses', 100)),
        getDocs(buildQuery('grades', 400)),
        getDocs(buildQuery('attendance', 400)),
      ])
    );

    students = stuSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        studentCode: data.studentCode,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        department: data.department,
        program: data.program,
        yearLevel: data.yearLevel,
        status: data.status,
        advisor: data.advisor,
        enrollmentDate: data.enrollmentDate,
        gpa: data.gpa,
        creditsCompleted: data.creditsCompleted,
        notes: data.notes,
        ownerId: data.ownerId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    courses = crsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        courseCode: data.courseCode,
        title: data.title,
        department: data.department,
        instructor: data.instructor,
        credits: data.credits,
        capacity: data.capacity,
        term: data.term,
        schedule: data.schedule,
        status: data.status,
        ownerId: data.ownerId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    grades = grdSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        studentId: data.studentId,
        studentName: data.studentName,
        studentCode: data.studentCode,
        courseId: data.courseId,
        courseCode: data.courseCode,
        courseTitle: data.courseTitle,
        term: data.term,
        credits: data.credits,
        letterGrade: data.letterGrade,
        numericScore: data.numericScore,
        gradePoints: data.gradePoints,
        ownerId: data.ownerId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    attendance = attSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        studentId: data.studentId,
        studentName: data.studentName,
        studentCode: data.studentCode,
        courseId: data.courseId,
        courseCode: data.courseCode,
        date: data.date,
        status: data.status,
        notes: data.notes,
        ownerId: data.ownerId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students|courses|grades|attendance');
  }

  try {
    const metaSnap = await getDoc(doc(db, 'meta', uid));
    hasSeeded = metaSnap.exists();
  } catch {
    hasSeeded = false;
  }

  return { students, courses, grades, attendance, hasSeeded };
}

export async function seedSampleCohortFirestore(uid: string): Promise<void> {
  const metaRef = doc(db, 'meta', uid);
  const existingMeta = await getDoc(metaRef);
  if (existingMeta.exists()) {
    return;
  }

  const suffix = uid.slice(0, 6).replace(/[^a-zA-Z0-9]/g, 'x');
  const sample = createSampleDataset(uid);
  const idMapStudents = new Map<string, string>();
  const idMapCourses = new Map<string, string>();

  try {
    // Batch 1: Parent records (students + courses) so rules verify ownership for children
    const batch1 = writeBatch(db);
    for (const s of sample.students) {
      const newId = `${s.id}-${suffix}`;
      idMapStudents.set(s.id, newId);
      batch1.set(doc(db, 'students', newId), {
        studentCode: s.studentCode,
        firstName: s.firstName,
        lastName: s.lastName,
        email: s.email,
        phone: s.phone,
        department: s.department,
        program: s.program,
        yearLevel: s.yearLevel,
        status: s.status,
        advisor: s.advisor,
        enrollmentDate: s.enrollmentDate,
        gpa: s.gpa,
        creditsCompleted: s.creditsCompleted,
        notes: s.notes,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const c of sample.courses) {
      const newId = `${c.id}-${suffix}`;
      idMapCourses.set(c.id, newId);
      batch1.set(doc(db, 'courses', newId), {
        courseCode: c.courseCode,
        title: c.title,
        department: c.department,
        instructor: c.instructor,
        credits: c.credits,
        capacity: c.capacity,
        term: c.term,
        schedule: c.schedule,
        status: c.status,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    // Batch 2: Child records (grades + attendance) + sentinel flag
    const batch2 = writeBatch(db);
    for (const g of sample.grades) {
      const stuId = idMapStudents.get(g.studentId) ?? g.studentId;
      const crsId = idMapCourses.get(g.courseId) ?? g.courseId;
      batch2.set(doc(db, 'grades', `${g.id}-${suffix}`), {
        studentId: stuId,
        studentName: g.studentName,
        studentCode: g.studentCode,
        courseId: crsId,
        courseCode: g.courseCode,
        courseTitle: g.courseTitle,
        term: g.term,
        credits: g.credits,
        letterGrade: g.letterGrade,
        numericScore: g.numericScore,
        gradePoints: g.gradePoints,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const a of sample.attendance) {
      const stuId = idMapStudents.get(a.studentId) ?? a.studentId;
      const crsId = idMapCourses.get(a.courseId) ?? a.courseId;
      batch2.set(doc(db, 'attendance', `${a.id}-${suffix}`), {
        studentId: stuId,
        studentName: a.studentName,
        studentCode: a.studentCode,
        courseId: crsId,
        courseCode: a.courseCode,
        date: a.date,
        status: a.status,
        notes: a.notes,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch2.set(metaRef, {
      ownerId: uid,
      version: SEED_VERSION,
      seededAt: serverTimestamp(),
    });
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta|students|courses|grades|attendance');
  }
}

export async function createStudentDoc(uid: string, input: StudentInput): Promise<Student> {
  const id = makeDocId('stu');
  const path = `students/${id}`;
  try {
    await setDoc(doc(db, 'students', id), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { ...input, id, ownerId: uid, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentDoc(id: string, input: StudentInput): Promise<void> {
  const path = `students/${id}`;
  try {
    await updateDoc(doc(db, 'students', id), {
      ...input,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStudentGpaDoc(id: string, gpa: number): Promise<void> {
  const path = `students/${id}`;
  try {
    await updateDoc(doc(db, 'students', id), {
      gpa,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentDoc(id: string): Promise<void> {
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCourseDoc(uid: string, input: CourseInput): Promise<Course> {
  const id = makeDocId('crs');
  const path = `courses/${id}`;
  try {
    await setDoc(doc(db, 'courses', id), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { ...input, id, ownerId: uid, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCourseDoc(id: string, input: CourseInput): Promise<void> {
  const path = `courses/${id}`;
  try {
    await updateDoc(doc(db, 'courses', id), {
      ...input,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCourseDoc(id: string): Promise<void> {
  const path = `courses/${id}`;
  try {
    await deleteDoc(doc(db, 'courses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGradeDoc(
  uid: string,
  payload: Omit<GradeRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<GradeRecord> {
  const id = makeDocId('grd');
  const path = `grades/${id}`;
  try {
    await setDoc(doc(db, 'grades', id), {
      ...payload,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { ...payload, id, ownerId: uid, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGradeDoc(
  id: string,
  payload: {
    term: string;
    credits: number;
    letterGrade: LetterGrade;
    numericScore: number;
    gradePoints: number;
  }
): Promise<void> {
  const path = `grades/${id}`;
  try {
    await updateDoc(doc(db, 'grades', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGradeDoc(id: string): Promise<void> {
  const path = `grades/${id}`;
  try {
    await deleteDoc(doc(db, 'grades', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAttendanceDoc(
  uid: string,
  student: Student,
  course: Course,
  input: AttendanceInput
): Promise<AttendanceRecord> {
  const id = makeDocId('att');
  const path = `attendance/${id}`;
  const payload = {
    studentId: student.id,
    studentName: `${student.firstName} ${student.lastName}`,
    studentCode: student.studentCode,
    courseId: course.id,
    courseCode: course.courseCode,
    date: input.date,
    status: input.status,
    notes: input.notes.trim(),
  };
  try {
    await setDoc(doc(db, 'attendance', id), {
      ...payload,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date().toISOString();
    return { ...payload, id, ownerId: uid, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAttendanceDoc(
  id: string,
  payload: { status: AttendanceRecord['status']; notes: string }
): Promise<void> {
  const path = `attendance/${id}`;
  try {
    await updateDoc(doc(db, 'attendance', id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAttendanceDoc(id: string): Promise<void> {
  const path = `attendance/${id}`;
  try {
    await deleteDoc(doc(db, 'attendance', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
