import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import {
  deleteFirestoreDocWithToken,
  getFirestoreDocWithToken,
  getServiceAccountAccessToken,
  listFirestoreCollectionWithToken,
  setFirestoreDocWithToken,
} from '@/lib/firebase/serverAdmin';
import { verifySessionToken } from '@/lib/security/sessionToken';
import { canManageTests } from '@/lib/security/roles';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COLLECTION = 'practice_tests';
const TMP_CACHE_PATH = '/tmp/mcs-practice-tests-cache.json';

const ALLOWED_TEST_CLASSES = ['Class 7', 'Class 8', 'Class 9', 'Class 10'] as const;
const ALLOWED_TEST_SUBJECTS = ['Maths', 'Science', 'Social Science', 'ETC'] as const;

export interface PracticeQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  topic?: string;
}

export interface PracticeTestItem {
  id: string;
  title: string;
  className: string;
  subject: string;
  chapter: string;
  durationMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  isPublished: boolean;
  questions: PracticeQuestion[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

async function readTmpTests(): Promise<PracticeTestItem[]> {
  try {
    const raw = await fs.readFile(TMP_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeTmpTests(items: PracticeTestItem[]): Promise<void> {
  try {
    await fs.writeFile(TMP_CACHE_PATH, JSON.stringify(items), 'utf8');
  } catch {
    // ignore /tmp write errors on restricted filesystems
  }
}

function normalizeClassName(raw: unknown): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s === '7' || s === 'class 7' || s === 'vii' || s === 'class vii') return 'Class 7';
  if (s === '8' || s === 'class 8' || s === 'viii' || s === 'class viii') return 'Class 8';
  if (s === '9' || s === 'class 9' || s === 'ix' || s === 'class ix') return 'Class 9';
  if (s === '10' || s === 'class 10' || s === 'x' || s === 'class x') return 'Class 10';
  return ALLOWED_TEST_CLASSES.find((c) => c.toLowerCase() === s) || '';
}

function normalizeSubject(raw: unknown): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'math' || s === 'maths' || s === 'mathematics') return 'Maths';
  if (s === 'sci' || s === 'science') return 'Science';
  if (
    s === 'social' ||
    s === 'sst' ||
    s === 'social science' ||
    s === 'social studies' ||
    s === 'history' ||
    s === 'geography' ||
    s === 'civics'
  ) {
    return 'Social Science';
  }
  if (s === 'etc' || s === 'other' || s === 'general' || s === 'gk' || s === 'computer') {
    return 'ETC';
  }
  return ALLOWED_TEST_SUBJECTS.find((sub) => sub.toLowerCase() === s) || '';
}

function parseQuestionsArray(rawQuestions: unknown): { ok: true; questions: PracticeQuestion[] } | { ok: false; error: string } {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { ok: false, error: 'Questions array must contain at least 1 question.' };
  }

  const parsed: PracticeQuestion[] = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i] as Record<string, any>;
    if (!q || typeof q !== 'object') {
      return { ok: false, error: `Question #${i + 1} must be an object.` };
    }
    const text = String(q.question ?? q.q ?? q.text ?? q.prompt ?? '').trim();
    if (!text) {
      return { ok: false, error: `Question #${i + 1} is missing "question" text.` };
    }

    let options: string[] = [];
    if (Array.isArray(q.options)) {
      options = q.options.map((opt) => String(opt ?? '').trim()).filter(Boolean);
    } else if (q.optionA !== undefined || q.a !== undefined) {
      options = [
        String(q.optionA ?? q.a ?? '').trim(),
        String(q.optionB ?? q.b ?? '').trim(),
        String(q.optionC ?? q.c ?? '').trim(),
        String(q.optionD ?? q.d ?? '').trim(),
      ].filter(Boolean);
    }

    if (options.length < 2 || options.length > 6) {
      return { ok: false, error: `Question #${i + 1} ("${text.slice(0, 32)}...") must have 2 to 6 non-empty options.` };
    }

    let correctIndex = -1;
    const rawAns = q.correctIndex ?? q.answerIndex ?? q.correct ?? q.answer ?? q.ans;
    if (typeof rawAns === 'number' && Number.isInteger(rawAns)) {
      // Support both 0-based (0..3) directly
      correctIndex = rawAns;
    } else if (typeof rawAns === 'string') {
      const trimmed = rawAns.trim();
      const upper = trimmed.toUpperCase();
      if (upper === 'A') correctIndex = 0;
      else if (upper === 'B') correctIndex = 1;
      else if (upper === 'C') correctIndex = 2;
      else if (upper === 'D') correctIndex = 3;
      else if (upper === 'E') correctIndex = 4;
      else if (upper === 'F') correctIndex = 5;
      else if (/^\d+$/.test(trimmed)) {
        correctIndex = Number(trimmed);
      } else {
        const matchIdx = options.findIndex((o) => o.toLowerCase() === trimmed.toLowerCase());
        if (matchIdx >= 0) correctIndex = matchIdx;
      }
    }

    if (correctIndex < 0 || correctIndex >= options.length) {
      return {
        ok: false,
        error: `Question #${i + 1} has invalid correct answer ("${String(rawAns)}"). Use 0-${options.length - 1} or A-${String.fromCharCode(64 + options.length)}.`,
      };
    }

    parsed.push({
      id: String(q.id || `q_${i + 1}_${Math.random().toString(36).slice(2, 7)}`),
      question: text,
      options,
      correctIndex,
      explanation: String(q.explanation ?? q.solution ?? '').trim(),
      topic: String(q.topic ?? q.chapter ?? '').trim(),
    });
  }

  return { ok: true, questions: parsed };
}

function sanitizeDocToTest(doc: Record<string, any>): PracticeTestItem | null {
  const id = String(doc.id || doc._id || '').trim();
  const title = String(doc.title || '').trim();
  const className = normalizeClassName(doc.className);
  const subject = normalizeSubject(doc.subject);
  if (!id || !title || !className || !subject) return null;

  const rawQuestions = Array.isArray(doc.questions) ? doc.questions : [];
  const questions: PracticeQuestion[] = rawQuestions
    .map((q: any, idx: number) => ({
      id: String(q?.id || `q_${idx + 1}`),
      question: String(q?.question || '').trim(),
      options: Array.isArray(q?.options) ? q.options.map((o: any) => String(o ?? '')) : [],
      correctIndex: Number(q?.correctIndex ?? 0),
      explanation: String(q?.explanation || ''),
      topic: String(q?.topic || ''),
    }))
    .filter((q: PracticeQuestion) => q.question && q.options.length >= 2);

  if (questions.length === 0) return null;

  return {
    id,
    title,
    className,
    subject,
    chapter: String(doc.chapter || '').trim(),
    durationMinutes: Math.max(1, Math.min(240, Number(doc.durationMinutes) || 20)),
    positiveMarks: Math.max(0.25, Number(doc.positiveMarks) || 1),
    negativeMarks: Math.max(0, Number(doc.negativeMarks) || 0),
    isPublished: doc.isPublished !== false,
    questions,
    createdBy: String(doc.createdBy || ''),
    createdAt: String(doc.createdAt || doc.updatedAt || new Date().toISOString()),
    updatedAt: String(doc.updatedAt || doc.createdAt || new Date().toISOString()),
  };
}

async function loadAllTests(): Promise<PracticeTestItem[]> {
  const auth = await getServiceAccountAccessToken();
  let items: PracticeTestItem[] = [];

  if (auth) {
    const res = await listFirestoreCollectionWithToken(auth.accessToken, COLLECTION, 200, auth.projectId);
    if (res.ok) {
      items = res.docs
        .map(sanitizeDocToTest)
        .filter((t): t is PracticeTestItem => Boolean(t));
      await writeTmpTests(items);
    }
  }

  if (items.length === 0) {
    const cached = await readTmpTests();
    if (cached.length > 0) items = cached;
  }

  items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return items;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const includeDrafts = searchParams.get('includeDrafts') === '1';
    const classFilter = normalizeClassName(searchParams.get('className'));
    const subjectFilter = normalizeSubject(searchParams.get('subject'));

    let isAuthorizedAdmin = false;
    if (includeDrafts) {
      const token = req.cookies.get('mcs_admin_session')?.value;
      const session = await verifySessionToken(token);
      if (session && canManageTests(session.role)) {
        isAuthorizedAdmin = true;
      }
    }

    const allTests = await loadAllTests();
    const filtered = allTests.filter((test) => {
      if (!isAuthorizedAdmin && !test.isPublished) return false;
      if (classFilter && test.className !== classFilter) return false;
      if (subjectFilter && test.subject !== subjectFilter) return false;
      return true;
    });

    return NextResponse.json(
      { ok: true, tests: filtered },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('[/api/tests GET]', error);
    return NextResponse.json({ ok: false, error: 'Failed to load tests.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('mcs_admin_session')?.value;
    const session = await verifySessionToken(token);
    if (!session) {
      return NextResponse.json({ ok: false, error: 'Admin authentication required.' }, { status: 401 });
    }
    if (!canManageTests(session.role)) {
      return NextResponse.json(
        { ok: false, error: 'Only SuperAdmin, General Admin, or Android App Admin can manage tests.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const action = String(body?.action || 'save_test');
    const auth = await getServiceAccountAccessToken();
    const existingList = await loadAllTests();
    const nowIso = new Date().toISOString();

    if (action === 'delete_test') {
      const id = String(body?.id || '').trim();
      if (!id) {
        return NextResponse.json({ ok: false, error: 'Test ID is required.' }, { status: 400 });
      }
      if (auth) {
        await deleteFirestoreDocWithToken(auth.accessToken, COLLECTION, id, auth.projectId);
      }
      const remaining = existingList.filter((t) => t.id !== id);
      await writeTmpTests(remaining);
      return NextResponse.json({ ok: true, deletedId: id });
    }

    if (action === 'toggle_publish') {
      const id = String(body?.id || '').trim();
      const target = existingList.find((t) => t.id === id);
      let docToSave: PracticeTestItem | null = target || null;

      if (!docToSave && auth) {
        const fetched = await getFirestoreDocWithToken(auth.accessToken, COLLECTION, id, auth.projectId);
        if (fetched) docToSave = sanitizeDocToTest(fetched);
      }
      if (!docToSave) {
        return NextResponse.json({ ok: false, error: 'Test not found.' }, { status: 404 });
      }

      const updated: PracticeTestItem = {
        ...docToSave,
        isPublished: typeof body?.isPublished === 'boolean' ? body.isPublished : !docToSave.isPublished,
        updatedAt: nowIso,
      };
      if (auth) {
        await setFirestoreDocWithToken(auth.accessToken, COLLECTION, updated.id, updated, auth.projectId);
      }
      const merged = [updated, ...existingList.filter((t) => t.id !== updated.id)];
      await writeTmpTests(merged);
      return NextResponse.json({ ok: true, test: updated });
    }

    if (action === 'save_test') {
      const rawTest = body?.test && typeof body.test === 'object' ? body.test : body;
      const title = String(rawTest?.title || '').trim();
      const className = normalizeClassName(rawTest?.className);
      const subject = normalizeSubject(rawTest?.subject);
      if (!title) {
        return NextResponse.json({ ok: false, error: 'Test title is required.' }, { status: 400 });
      }
      if (!className) {
        return NextResponse.json(
          { ok: false, error: 'Class must be Class 7, Class 8, Class 9, or Class 10.' },
          { status: 400 }
        );
      }
      if (!subject) {
        return NextResponse.json(
          { ok: false, error: 'Subject must be Maths, Science, Social Science, or ETC.' },
          { status: 400 }
        );
      }

      const parsedQ = parseQuestionsArray(rawTest?.questions);
      if (!parsedQ.ok) {
        return NextResponse.json({ ok: false, error: parsedQ.error }, { status: 400 });
      }

      const id =
        String(rawTest?.id || '').trim() ||
        `test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const prev = existingList.find((t) => t.id === id);

      const testDoc: PracticeTestItem = {
        id,
        title,
        className,
        subject,
        chapter: String(rawTest?.chapter || '').trim(),
        durationMinutes: Math.max(1, Math.min(240, Number(rawTest?.durationMinutes) || 20)),
        positiveMarks: Math.max(0.25, Number(rawTest?.positiveMarks) || 1),
        negativeMarks: Math.max(0, Number(rawTest?.negativeMarks) || 0),
        isPublished: rawTest?.isPublished !== false,
        questions: parsedQ.questions,
        createdBy: prev?.createdBy || session.email,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      if (auth) {
        const saved = await setFirestoreDocWithToken(
          auth.accessToken,
          COLLECTION,
          testDoc.id,
          testDoc,
          auth.projectId
        );
        if (!saved) {
          return NextResponse.json(
            { ok: false, error: 'Failed to save test to Firestore.' },
            { status: 500 }
          );
        }
      }

      const merged = [testDoc, ...existingList.filter((t) => t.id !== testDoc.id)];
      await writeTmpTests(merged);
      return NextResponse.json({ ok: true, test: testDoc });
    }

    if (action === 'bulk_import_json') {
      const payload = body?.payload;
      const defaultClassName = normalizeClassName(body?.className);
      const defaultSubject = normalizeSubject(body?.subject);
      const defaultTitle = String(body?.title || '').trim();
      const defaultChapter = String(body?.chapter || '').trim();
      const defaultDuration = Math.max(1, Math.min(240, Number(body?.durationMinutes) || 20));
      const defaultPos = Math.max(0.25, Number(body?.positiveMarks) || 1);
      const defaultNeg = Math.max(0, Number(body?.negativeMarks) || 0);
      const defaultPublished = body?.isPublished !== false;

      let rawTests: any[] = [];
      if (Array.isArray(payload)) {
        // Could be an array of question objects OR an array of test objects
        const looksLikeQuestions =
          payload.length > 0 &&
          typeof payload[0] === 'object' &&
          payload[0] !== null &&
          ('question' in payload[0] || 'q' in payload[0] || 'options' in payload[0]) &&
          !('questions' in payload[0]);

        if (looksLikeQuestions) {
          rawTests = [
            {
              title: defaultTitle,
              className: defaultClassName,
              subject: defaultSubject,
              chapter: defaultChapter,
              durationMinutes: defaultDuration,
              positiveMarks: defaultPos,
              negativeMarks: defaultNeg,
              isPublished: defaultPublished,
              questions: payload,
            },
          ];
        } else {
          rawTests = payload;
        }
      } else if (payload && typeof payload === 'object') {
        if (Array.isArray(payload.tests)) {
          rawTests = payload.tests;
        } else if (Array.isArray(payload.questions)) {
          rawTests = [payload];
        } else {
          return NextResponse.json(
            { ok: false, error: 'JSON object must contain a "questions" array or a "tests" array.' },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400 });
      }

      if (rawTests.length === 0) {
        return NextResponse.json({ ok: false, error: 'No tests found in JSON.' }, { status: 400 });
      }

      const imported: PracticeTestItem[] = [];
      for (let idx = 0; idx < rawTests.length; idx++) {
        const item = rawTests[idx];
        const title = String(item?.title || defaultTitle).trim();
        const className = normalizeClassName(item?.className || defaultClassName);
        const subject = normalizeSubject(item?.subject || defaultSubject);
        if (!title) {
          return NextResponse.json(
            { ok: false, error: `Test #${idx + 1} is missing a "title" (enter it in the form or JSON).` },
            { status: 400 }
          );
        }
        if (!className) {
          return NextResponse.json(
            { ok: false, error: `Test "${title}" must specify className (Class 7, Class 8, Class 9, or Class 10).` },
            { status: 400 }
          );
        }
        if (!subject) {
          return NextResponse.json(
            { ok: false, error: `Test "${title}" must specify subject (Maths, Science, Social Science, or ETC).` },
            { status: 400 }
          );
        }

        const parsedQ = parseQuestionsArray(item?.questions);
        if (!parsedQ.ok) {
          return NextResponse.json(
            { ok: false, error: `Test "${title}": ${parsedQ.error}` },
            { status: 400 }
          );
        }

        const testDoc: PracticeTestItem = {
          id: `test_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          className,
          subject,
          chapter: String(item?.chapter || defaultChapter).trim(),
          durationMinutes: Math.max(1, Math.min(240, Number(item?.durationMinutes) || defaultDuration)),
          positiveMarks: Math.max(0.25, Number(item?.positiveMarks) || defaultPos),
          negativeMarks: Math.max(
            0,
            item?.negativeMarks !== undefined ? Number(item.negativeMarks) : defaultNeg
          ),
          isPublished: typeof item?.isPublished === 'boolean' ? item.isPublished : defaultPublished,
          questions: parsedQ.questions,
          createdBy: session.email,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        imported.push(testDoc);
      }

      if (auth) {
        for (const t of imported) {
          const ok = await setFirestoreDocWithToken(auth.accessToken, COLLECTION, t.id, t, auth.projectId);
          if (!ok) {
            return NextResponse.json(
              { ok: false, error: `Firestore save failed for "${t.title}".` },
              { status: 500 }
            );
          }
        }
      }

      const merged = [...imported, ...existingList];
      await writeTmpTests(merged);
      return NextResponse.json({ ok: true, importedCount: imported.length, tests: imported });
    }

    return NextResponse.json({ ok: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error('[/api/tests POST]', error);
    return NextResponse.json({ ok: false, error: 'Failed to process request.' }, { status: 500 });
  }
}
