import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, firebaseConfig, firestore } from './config';

export interface FirestoreClassRecord {
  id: string;
  className: string;
  sectionName: string;
  classTeacher: string;
  classTeacherEmail?: string;
  room: string;
  capacity: number;
  enrolledCount: number;
}

export async function syncClassToFirestore(
  cls: FirestoreClassRecord
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined') return { ok: false, error: 'Not in browser' };
  if (!auth.currentUser) {
    return {
      ok: false,
      error: 'Firebase Auth is not active in this browser. Sign out and sign in as SuperAdmin to sync to Firestore.',
    };
  }
  try {
    const cleanEmail = (cls.classTeacherEmail || '').trim().toLowerCase();
    await setDoc(
      doc(firestore, 'classes', cls.id),
      {
        id: cls.id,
        className: cls.className,
        sectionName: cls.sectionName,
        classTeacher: cls.classTeacher,
        classTeacherEmail: cleanEmail,
        room: cls.room,
        capacity: cls.capacity,
        enrolledCount: cls.enrolledCount ?? 0,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err: any) {
    console.warn('Firestore class sync failed:', err);
    return { ok: false, error: err?.message || 'Firestore write rejected' };
  }
}

export async function deleteClassFromFirestore(id: string): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser) return;
  try {
    await deleteDoc(doc(firestore, 'classes', id));
  } catch (err) {
    console.warn('Firestore class delete skipped:', err);
  }
}

export async function fetchClassesFromFirestore(
  role: string,
  email: string
): Promise<FirestoreClassRecord[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const cleanEmail = email.trim().toLowerCase();
    const classesRef = collection(firestore, 'classes');
    const q =
      role === 'teacher' && cleanEmail
        ? query(classesRef, where('classTeacherEmail', '==', cleanEmail))
        : classesRef;
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<FirestoreClassRecord>;
      return {
        id: data.id || d.id,
        className: data.className || '',
        sectionName: data.sectionName || '',
        classTeacher: data.classTeacher || '',
        classTeacherEmail: (data.classTeacherEmail || '').toLowerCase(),
        room: data.room || '',
        capacity: typeof data.capacity === 'number' ? data.capacity : 40,
        enrolledCount: typeof data.enrolledCount === 'number' ? data.enrolledCount : 0,
      };
    });
  } catch (err) {
    console.warn('Firestore class fetch skipped:', err);
    return [];
  }
}

export async function provisionStudentAuthAccount(
  _studentId: string,
  _portalPassword: string,
  _previousPassword?: string
): Promise<void> {
  // No-op: Student logins verify directly against Firestore via server Service Account
  // so no per-student Firebase Authentication accounts are created.
}

export async function syncStudentToFirestore(
  student: Record<string, any>,
  _previousPassword?: string
): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !student?.studentId) return;
  try {
    const clean = JSON.parse(
      JSON.stringify({
        ...student,
        updatedAt: new Date().toISOString(),
      })
    );
    await setDoc(doc(firestore, 'students', student.studentId), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore student sync skipped:', err);
  }
}

export async function fetchStudentsFromFirestore(
  role: string,
  assignedClassIds: string[]
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const studentsRef = collection(firestore, 'students');
    if (role === 'teacher') {
      if (assignedClassIds.length === 0) return [];
      const results: any[] = [];
      for (const cid of assignedClassIds) {
        const q = query(studentsRef, where('classId', '==', cid));
        const snap = await getDocs(q);
        snap.docs.forEach((d) => results.push(d.data()));
      }
      return results;
    }
    const snap = await getDocs(studentsRef);
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.warn('Firestore student fetch skipped:', err);
    return [];
  }
}

export async function syncApprovalToFirestore(approval: Record<string, any>): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !approval?.id) return;
  try {
    const clean = JSON.parse(
      JSON.stringify({
        ...approval,
        updatedAt: new Date().toISOString(),
      })
    );
    await setDoc(doc(firestore, 'pending_approvals', approval.id), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore approval sync skipped:', err);
  }
}

export async function fetchApprovalsFromFirestore(
  role: string,
  email: string
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const ref = collection(firestore, 'pending_approvals');
    const cleanEmail = email.trim().toLowerCase();
    const q =
      role === 'superadmin'
        ? ref
        : query(ref, where('requestedBy', '==', cleanEmail));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.warn('Firestore approval fetch skipped:', err);
    return [];
  }
}

export async function fetchApplicationsFromFirestore(): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const snap = await getDocs(collection(firestore, 'applications'));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  } catch (err) {
    console.warn('Firestore applications fetch skipped:', err);
    return [];
  }
}

export async function syncCmsLinksToFirestore(
  academicLinks: { title: string; url: string }[],
  downloads: { title: string; url: string }[]
): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser) return;
  try {
    await setDoc(
      doc(firestore, 'cms_public', 'homepage_links'),
      { academicLinks, downloads, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firestore homepage_links sync skipped:', err);
  }
}

export async function syncSystemSettingsToFirestore(
  settings: Record<string, any>
): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser) return;
  try {
    const clean = JSON.parse(
      JSON.stringify({ ...settings, updatedAt: new Date().toISOString() })
    );
    await setDoc(doc(firestore, 'cms_public', 'system_settings'), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore system_settings sync skipped:', err);
  }
}

export async function syncFeesContentToFirestore(
  feesContent: Record<string, any>
): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser) return;
  try {
    const clean = JSON.parse(
      JSON.stringify({ ...feesContent, updatedAt: new Date().toISOString() })
    );
    await setDoc(doc(firestore, 'cms_public', 'fees_content'), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore fees_content sync skipped:', err);
  }
}

export async function syncInvoiceToFirestore(
  invoice: Record<string, any>
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined' || !auth.currentUser || !invoice?.id) {
    return { ok: false, error: 'Not authenticated in Firebase' };
  }
  try {
    const clean = JSON.parse(
      JSON.stringify({
        ...invoice,
        updatedAt: new Date().toISOString(),
      })
    );
    await setDoc(doc(firestore, 'fee_invoices', invoice.id), clean, { merge: true });
    return { ok: true };
  } catch (err: any) {
    console.warn('Firestore invoice sync failed:', err);
    return { ok: false, error: err?.message || 'Firestore write rejected' };
  }
}

export async function deleteInvoiceFromFirestore(id: string): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !id) return;
  try {
    await deleteDoc(doc(firestore, 'fee_invoices', id));
  } catch (err) {
    console.warn('Firestore invoice delete skipped:', err);
  }
}

export async function fetchInvoicesFromFirestore(
  role: string,
  assignedClassIds: string[]
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const ref = collection(firestore, 'fee_invoices');
    if (role === 'teacher') {
      if (assignedClassIds.length === 0) return [];
      const results: any[] = [];
      for (const cid of assignedClassIds) {
        const q = query(ref, where('classId', '==', cid));
        const snap = await getDocs(q);
        snap.docs.forEach((d) => results.push(d.data()));
      }
      return results;
    }
    const snap = await getDocs(ref);
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.warn('Firestore invoice fetch skipped:', err);
    return [];
  }
}

export async function fetchStudentInvoicesFromFirestore(
  studentId: string
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser || !studentId) return [];
  try {
    const ref = collection(firestore, 'fee_invoices');
    const cleanId = studentId.trim().toUpperCase();
    const snap = await getDocs(query(ref, where('studentId', '==', cleanId)));
    return snap.docs.map((d) => d.data());
  } catch (err) {
    console.warn('Firestore student invoice fetch skipped:', err);
    return [];
  }
}

export async function syncResultToFirestore(result: Record<string, any>): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !result?.id) return;
  try {
    const clean = JSON.parse(JSON.stringify({ ...result, updatedAt: new Date().toISOString() }));
    await setDoc(doc(firestore, 'results', result.id), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore result sync skipped:', err);
  }
}

export async function deleteResultFromFirestore(id: string): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !id) return;
  try {
    await deleteDoc(doc(firestore, 'results', id));
  } catch (err) {
    console.warn('Firestore result delete skipped:', err);
  }
}

export async function fetchResultsFromFirestore(
  role: string,
  assignedClassIds: string[]
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const ref = collection(firestore, 'results');
    if (role === 'teacher') {
      if (assignedClassIds.length === 0) return [];
      const out: any[] = [];
      for (const cid of assignedClassIds) {
        const snap = await getDocs(query(ref, where('classId', '==', cid)));
        snap.docs.forEach((d) => out.push(d.data()));
      }
      return out;
    }
    const snap = await getDocs(ref);
    return snap.docs.map((d) => d.data());
  } catch {
    return [];
  }
}

export async function syncAdmitCardToFirestore(card: Record<string, any>): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !card?.id) return;
  try {
    const clean = JSON.parse(JSON.stringify({ ...card, updatedAt: new Date().toISOString() }));
    await setDoc(doc(firestore, 'admit_cards', card.id), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore admit card sync skipped:', err);
  }
}

export async function deleteAdmitCardFromFirestore(id: string): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !id) return;
  try {
    await deleteDoc(doc(firestore, 'admit_cards', id));
  } catch (err) {
    console.warn('Firestore admit card delete skipped:', err);
  }
}

export async function fetchAdmitCardsFromFirestore(
  role: string,
  assignedClassIds: string[]
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const ref = collection(firestore, 'admit_cards');
    if (role === 'teacher') {
      if (assignedClassIds.length === 0) return [];
      const out: any[] = [];
      for (const cid of assignedClassIds) {
        const snap = await getDocs(query(ref, where('classId', '==', cid)));
        snap.docs.forEach((d) => out.push(d.data()));
      }
      return out;
    }
    const snap = await getDocs(ref);
    return snap.docs.map((d) => d.data());
  } catch {
    return [];
  }
}

export async function syncAttendanceToFirestore(record: Record<string, any>): Promise<void> {
  if (typeof window === 'undefined' || !auth.currentUser || !record?.classId || !record?.date) return;
  try {
    const docId = `${record.classId}_${record.date}`;
    const clean = JSON.parse(JSON.stringify({ ...record, updatedAt: new Date().toISOString() }));
    await setDoc(doc(firestore, 'attendance', docId), clean, { merge: true });
  } catch (err) {
    console.warn('Firestore attendance sync skipped:', err);
  }
}

export async function fetchAttendanceFromFirestore(
  role: string,
  assignedClassIds: string[]
): Promise<any[]> {
  if (typeof window === 'undefined' || !auth.currentUser) return [];
  try {
    const ref = collection(firestore, 'attendance');
    if (role === 'teacher') {
      if (assignedClassIds.length === 0) return [];
      const out: any[] = [];
      for (const cid of assignedClassIds) {
        const snap = await getDocs(query(ref, where('classId', '==', cid)));
        snap.docs.forEach((d) => out.push(d.data()));
      }
      return out;
    }
    const snap = await getDocs(ref);
    return snap.docs.map((d) => d.data());
  } catch {
    return [];
  }
}
