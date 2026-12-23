# Meridian Registrar — Security Specification

## 1. Data Invariants
1. **Owner & Admin Isolation**: Every `Student`, `Course`, `GradeRecord`, `AttendanceRecord`, and `SeedMeta` document belongs to an authenticated verified user (`ownerId == request.auth.uid`). Only the owner or a verified administrator (`isAdmin()`) may read, list, update, or delete that document.
2. **PII Isolation**: User profiles (`/users/{userId}`) and student records (`/students/{studentId}`) contain emails and phone numbers. No blanket `isSignedIn()` reads or list queries are permitted; rules enforce `ownerId == request.auth.uid || isAdmin()` (or `userId == request.auth.uid || isAdmin()` for `/users`).
3. **Self-Assigned Role Prevention**: During `/users/{userId}` creation, non-admin users can only assign `role: 'staff'`. Users can never escalate their own `role` to `'admin'` during updates.
4. **Relational Integrity**: On `GradeRecord` and `AttendanceRecord` creation, referenced `studentId` and `courseId` documents MUST exist and belong to the same owner (`request.auth.uid`) or caller must be admin.
5. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time` on creation; `ownerId` and `createdAt` are immutable on update; `updatedAt` must equal `request.time` on update.
6. **Strict Schema Enforcement**: Every write rejects unknown ("shadow") keys, enforces explicit `.size()` bounds on every string, validates numeric ranges (`gpa` 0–4, `numericScore` 0–100, `yearLevel` 1–6, `credits` 1–6), and enforces regex patterns matching `firebase-blueprint.json`.

## 2. Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Student Create**: `{ ...validStudent, isVerified: true }` -> DENIED (`hasOnly`).
2. **Identity Spoofing on Student Create**: `{ ...validStudent, ownerId: "other-uid" }` -> DENIED (`ownerId == request.auth.uid`).
3. **Unverified Email Write**: Valid payload with `email_verified: false` -> DENIED (`isVerifiedUser()`).
4. **Self-Assigned Admin Role on Profile Create**: `{ uid, email, displayName, institution, role: "admin", createdAt, updatedAt }` -> DENIED for non-bootstrapped user.
5. **Role Escalation on Profile Update**: `{ role: "admin", updatedAt }` -> DENIED (`affectedKeys().hasOnly(['displayName', 'institution', 'updatedAt'])`).
6. **Oversized ID Poisoning**: Document ID of length 200 or containing spaces/slashes -> DENIED (`isValidId`).
7. **Oversized String Payload (Denial of Wallet)**: `notes` with 10,000 characters -> DENIED (`size() <= 500`).
8. **Out-of-Range Grade Value**: `numericScore: 150` or `gradePoints: 9.0` -> DENIED.
9. **Client Timestamp Forgery**: `createdAt: "2020-01-01T00:00:00Z"` -> DENIED (`createdAt == request.time`).
10. **Immutable Field Overwrite**: Update student changing `ownerId` or `createdAt` -> DENIED.
11. **Orphaned Grade Creation**: `GradeRecord` referencing nonexistent `studentId` or another user's `courseId` -> DENIED (`get()` owner check).
12. **Blanket List Scraping**: Unfiltered `list` query by another authenticated user -> DENIED (`resource.data.ownerId == request.auth.uid || isAdmin()`).
