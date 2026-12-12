'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SchoolStore } from '@/lib/store/schoolData';

const TEST_CLASSES = ['Class 7', 'Class 8', 'Class 9', 'Class 10'] as const;
const TEST_SUBJECTS = ['Maths', 'Science', 'Social Science', 'ETC'] as const;

interface QuestionDraft {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  topic: string;
  explanation: string;
}

interface PracticeTestRecord {
  id: string;
  title: string;
  className: string;
  subject: string;
  chapter: string;
  durationMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  isPublished: boolean;
  questions: {
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
    topic?: string;
    explanation?: string;
  }[];
  createdBy?: string;
  updatedAt?: string;
}

function createEmptyQuestion(index = 1): QuestionDraft {
  return {
    id: `q_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    topic: '',
    explanation: '',
  };
}

const SAMPLE_JSON = JSON.stringify(
  {
    title: 'Chapter 1 Practice Quiz',
    className: 'Class 8',
    subject: 'Science',
    chapter: 'Crop Production & Management',
    durationMinutes: 15,
    positiveMarks: 2,
    negativeMarks: 0.5,
    isPublished: true,
    questions: [
      {
        question: 'Which of the following crops is grown during the Kharif season in India?',
        options: ['Wheat', 'Paddy', 'Mustard', 'Pea'],
        correctIndex: 1,
        topic: 'Agricultural Practices',
        explanation: 'Paddy (rice) requires high rainfall and is sown during the monsoon (Kharif) season.',
      },
      {
        question: 'The process of loosening and turning of soil is called:',
        options: ['Irrigation', 'Harvesting', 'Tilling or Ploughing', 'Winnowing'],
        correctIndex: 2,
        topic: 'Soil Preparation',
        explanation: 'Ploughing/tilling loosens the soil so roots can breathe and penetrate deeper.',
      },
    ],
  },
  null,
  2
);

export default function AdminTestsPage() {
  const [role, setRole] = useState<string>('superadmin');
  const [mode, setMode] = useState<'builder' | 'json'>('builder');
  const [tests, setTests] = useState<PracticeTestRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Builder form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [className, setClassName] = useState<string>('Class 7');
  const [subject, setSubject] = useState<string>('Maths');
  const [title, setTitle] = useState<string>('');
  const [chapter, setChapter] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(20);
  const [positiveMarks, setPositiveMarks] = useState<number>(2);
  const [negativeMarks, setNegativeMarks] = useState<number>(0.5);
  const [isPublished, setIsPublished] = useState<boolean>(true);
  const [questions, setQuestions] = useState<QuestionDraft[]>([createEmptyQuestion(1)]);

  // Bulk JSON state
  const [jsonClassName, setJsonClassName] = useState<string>('Class 8');
  const [jsonSubject, setJsonSubject] = useState<string>('Science');
  const [jsonTitle, setJsonTitle] = useState<string>('');
  const [jsonChapter, setJsonChapter] = useState<string>('');
  const [jsonDuration, setJsonDuration] = useState<number>(20);
  const [jsonPos, setJsonPos] = useState<number>(2);
  const [jsonNeg, setJsonNeg] = useState<number>(0.5);
  const [jsonPublished, setJsonPublished] = useState<boolean>(true);
  const [rawJson, setRawJson] = useState<string>('');

  // Library filters
  const [filterClass, setFilterClass] = useState<string>('All');
  const [filterSubject, setFilterSubject] = useState<string>('All');

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    if (type === 'ok') {
      setTimeout(() => setStatusBanner(null), 4000);
    }
  };

  const fetchTests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tests?includeDrafts=1&_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.tests)) {
        setTests(data.tests);
      } else {
        showNotice('err', data?.error || 'Could not load tests list.');
      }
    } catch {
      showNotice('err', 'Network error while fetching tests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setRole(SchoolStore.getActiveAdminSession().role);
    fetchTests();
  }, [fetchTests]);

  const resetBuilder = () => {
    setEditingId(null);
    setTitle('');
    setChapter('');
    setDurationMinutes(20);
    setPositiveMarks(2);
    setNegativeMarks(0.5);
    setIsPublished(true);
    setQuestions([createEmptyQuestion(1)]);
  };

  const updateQuestion = (index: number, patch: Partial<QuestionDraft>) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIndex: number, optIndex: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const nextOpts: [string, string, string, string] = [...q.options] as [
          string,
          string,
          string,
          string,
        ];
        nextOpts[optIndex] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleSaveBuilder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showNotice('err', 'Please enter a Test Title.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim()) {
        showNotice('err', `Question #${i + 1} text cannot be empty.`);
        return;
      }
      const validOpts = q.options.filter((o) => o.trim().length > 0);
      if (validOpts.length < 2) {
        showNotice('err', `Question #${i + 1} needs at least 2 options.`);
        return;
      }
      if (!q.options[q.correctIndex]?.trim()) {
        showNotice('err', `Question #${i + 1}: Selected correct option is empty.`);
        return;
      }
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_test',
          test: {
            id: editingId || undefined,
            title: title.trim(),
            className,
            subject,
            chapter: chapter.trim(),
            durationMinutes,
            positiveMarks,
            negativeMarks,
            isPublished,
            questions: questions.map((q) => ({
              id: q.id,
              question: q.question.trim(),
              options: q.options.map((o) => o.trim()).filter(Boolean),
              correctIndex: q.correctIndex,
              topic: q.topic.trim(),
              explanation: q.explanation.trim(),
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        showNotice('err', data?.error || 'Failed to save test.');
        return;
      }
      showNotice(
        'ok',
        editingId
          ? `Updated "${data.test.title}" successfully!`
          : `Published "${data.test.title}" (${data.test.questions.length} Qs) to ${data.test.className} → ${data.test.subject}.`
      );
      resetBuilder();
      await fetchTests();
    } catch {
      showNotice('err', 'Network error while saving test.');
    } finally {
      setSaving(false);
    }
  };

  const jsonPreview = useMemo(() => {
    if (!rawJson.trim()) return { ok: false as const, error: '', summary: '' };
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        const isQuestionsArray =
          parsed.length > 0 && ('question' in parsed[0] || 'q' in parsed[0] || 'options' in parsed[0]) && !('questions' in parsed[0]);
        if (isQuestionsArray) {
          return {
            ok: true as const,
            summary: `Valid JSON: 1 test with ${parsed.length} questions (will use the class/subject/title fields above).`,
          };
        }
        const totalQ = parsed.reduce((acc, t) => acc + (Array.isArray(t?.questions) ? t.questions.length : 0), 0);
        return { ok: true as const, summary: `Valid JSON: ${parsed.length} test(s), ${totalQ} total questions.` };
      }
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.tests)) {
          const totalQ = parsed.tests.reduce(
            (acc: number, t: any) => acc + (Array.isArray(t?.questions) ? t.questions.length : 0),
            0
          );
          return { ok: true as const, summary: `Valid JSON: ${parsed.tests.length} test(s), ${totalQ} total questions.` };
        }
        if (Array.isArray(parsed.questions)) {
          return {
            ok: true as const,
            summary: `Valid JSON: "${parsed.title || jsonTitle || 'Untitled'}" (${parsed.questions.length} questions).`,
          };
        }
      }
      return { ok: false as const, error: 'Expected a test object { title, questions: [...] }, questions array, or tests array.', summary: '' };
    } catch (err: any) {
      return { ok: false as const, error: err?.message || 'Invalid JSON syntax.', summary: '' };
    }
  }, [rawJson, jsonTitle]);

  const handleBulkJsonImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawJson.trim()) {
      showNotice('err', 'Paste JSON content or upload a .json file first.');
      return;
    }
    let parsedPayload: any;
    try {
      parsedPayload = JSON.parse(rawJson);
    } catch (err: any) {
      showNotice('err', `Invalid JSON: ${err?.message || 'syntax error'}`);
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_import_json',
          className: jsonClassName,
          subject: jsonSubject,
          title: jsonTitle.trim(),
          chapter: jsonChapter.trim(),
          durationMinutes: jsonDuration,
          positiveMarks: jsonPos,
          negativeMarks: jsonNeg,
          isPublished: jsonPublished,
          payload: parsedPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        showNotice('err', data?.error || 'Bulk import failed.');
        return;
      }
      showNotice('ok', `Imported ${data.importedCount} test(s) successfully!`);
      setRawJson('');
      setJsonTitle('');
      setJsonChapter('');
      await fetchTests();
    } catch {
      showNotice('err', 'Network error during JSON import.');
    } finally {
      setSaving(false);
    }
  };

  const handleJsonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setRawJson(ev.target.result);
      }
    };
    reader.readAsText(file);
  };

  const handleEditTest = (test: PracticeTestRecord) => {
    setMode('builder');
    setEditingId(test.id);
    setClassName(test.className);
    setSubject(test.subject);
    setTitle(test.title);
    setChapter(test.chapter || '');
    setDurationMinutes(test.durationMinutes);
    setPositiveMarks(test.positiveMarks);
    setNegativeMarks(test.negativeMarks);
    setIsPublished(test.isPublished);
    setQuestions(
      test.questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: [
          q.options[0] || '',
          q.options[1] || '',
          q.options[2] || '',
          q.options[3] || '',
        ],
        correctIndex: Math.min(Math.max(0, q.correctIndex), 3),
        topic: q.topic || '',
        explanation: q.explanation || '',
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePublish = async (test: PracticeTestRecord) => {
    try {
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_publish',
          id: test.id,
          isPublished: !test.isPublished,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        showNotice('ok', `${test.title} is now ${!test.isPublished ? 'Published' : 'Hidden (Draft)'}.`);
        await fetchTests();
      } else {
        showNotice('err', data?.error || 'Could not update publish status.');
      }
    } catch {
      showNotice('err', 'Network error updating publish status.');
    }
  };

  const handleDeleteTest = async (test: PracticeTestRecord) => {
    if (!window.confirm(`Delete "${test.title}" (${test.className} • ${test.subject})?`)) return;
    try {
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_test', id: test.id }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        showNotice('ok', `Deleted "${test.title}".`);
        if (editingId === test.id) resetBuilder();
        await fetchTests();
      } else {
        showNotice('err', data?.error || 'Could not delete test.');
      }
    } catch {
      showNotice('err', 'Network error deleting test.');
    }
  };

  const filteredTests = useMemo(() => {
    return tests.filter((t) => {
      if (filterClass !== 'All' && t.className !== filterClass) return false;
      if (filterSubject !== 'All' && t.subject !== filterSubject) return false;
      return true;
    });
  }, [tests, filterClass, filterSubject]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#0071E3] text-xs font-semibold mb-2">
            <span>Android Student App • Classes 7–10</span>
            <span className="text-gray-400">•</span>
            <span className="uppercase">{role}</span>
          </div>
          <h1 className="text-2xl font-bold text-[#1D1D1F] tracking-tight">Practice Tests & Quiz Bank</h1>
          <p className="text-sm text-[#6E6E73] mt-1">
            Add chapter-wise MCQ tests for Class 7, 8, 9 &amp; 10 (Maths, Science, Social Science, ETC) via Manual Builder or Bulk JSON. Student attempts are strictly private and never saved on the server.
          </p>
        </div>

        <div className="inline-flex bg-[#F5F5F7] p-1 rounded-2xl border border-gray-200 self-start">
          <button
            type="button"
            onClick={() => setMode('builder')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              mode === 'builder'
                ? 'bg-white text-[#1D1D1F] shadow-sm'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            ✏️ One-by-One Builder
          </button>
          <button
            type="button"
            onClick={() => setMode('json')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              mode === 'json'
                ? 'bg-white text-[#1D1D1F] shadow-sm'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            📦 Bulk JSON Import
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium border flex items-center justify-between ${
            statusBanner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Mode 1: One-by-One Question Builder */}
      {mode === 'builder' ? (
        <form onSubmit={handleSaveBuilder} className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#1D1D1F]">
                {editingId ? 'Edit Existing Practice Test' : 'Create New Practice Test'}
              </h2>
              <p className="text-xs text-[#6E6E73]">
                Questions render directly inside the Student App quiz screen with timer, palette, bookmark &amp; instant local answers.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetBuilder}
                className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-700"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Class</label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm font-medium text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
              >
                {TEST_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Subject Folder</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm font-medium text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
              >
                {TEST_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Test Title *</label>
              <input
                type="text"
                required
                placeholder="e.g., Quadratic Equations – Ch 4 Test"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Chapter / Unit Label</label>
              <input
                type="text"
                placeholder="e.g., Chapter 4 • Algebra"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Duration (Minutes)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1.5">+ Marks</label>
                <input
                  type="number"
                  step="0.25"
                  min={0.25}
                  value={positiveMarks}
                  onChange={(e) => setPositiveMarks(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-red-600 mb-1.5">- Negative</label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  value={negativeMarks}
                  onChange={(e) => setNegativeMarks(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Questions List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1D1D1F]">
                Questions ({questions.length})
              </h3>
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion(prev.length + 1)])}
                className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0071E3] text-xs font-bold transition"
              >
                + Add Question
              </button>
            </div>

            {questions.map((q, qIndex) => (
              <div
                key={q.id}
                className="rounded-2xl border border-gray-200 bg-[#F9FAFB] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
                    Q. {qIndex + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Topic tag (optional, e.g., Modern History)"
                      value={q.topic}
                      onChange={(e) => updateQuestion(qIndex, { topic: e.target.value })}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs text-[#1D1D1F] w-48 outline-none focus:border-[#0071E3]"
                    />
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) => prev.filter((_, idx) => idx !== qIndex))
                        }
                        className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={2}
                  required
                  placeholder="Enter question statement..."
                  value={q.question}
                  onChange={(e) => updateQuestion(qIndex, { question: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-[#1D1D1F] outline-none focus:border-[#0071E3]"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((letter, optIdx) => {
                    const isCorrect = q.correctIndex === optIdx;
                    return (
                      <div
                        key={letter}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition ${
                          isCorrect
                            ? 'border-emerald-400 bg-emerald-50/70'
                            : 'border-gray-200 bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => updateQuestion(qIndex, { correctIndex: optIdx })}
                          title="Click to mark as correct answer"
                          className={`w-7 h-7 rounded-full text-xs font-bold shrink-0 transition ${
                            isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {letter}
                        </button>
                        <input
                          type="text"
                          placeholder={`Option ${letter}${optIdx < 2 ? ' *' : ' (optional)'}`}
                          value={q.options[optIdx]}
                          onChange={(e) => updateOption(qIndex, optIdx, e.target.value)}
                          className="w-full text-sm bg-transparent outline-none text-[#1D1D1F]"
                        />
                        {isCorrect && (
                          <span className="text-[11px] font-bold text-emerald-700 shrink-0">✓ Answer</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <input
                  type="text"
                  placeholder="Solution / Explanation (shown to student after submitting)"
                  value={q.explanation}
                  onChange={(e) => updateQuestion(qIndex, { explanation: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-[#1D1D1F] outline-none focus:border-[#0071E3]"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-gray-100">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1D1D1F] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-4 h-4 accent-[#0071E3] rounded"
              />
              Publish immediately in Student App
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion(prev.length + 1)])}
                className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-sm font-semibold text-[#1D1D1F]"
              >
                + Add Another Q
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0062C4] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition"
              >
                {saving ? 'Saving...' : editingId ? 'Update Practice Test' : 'Save & Publish Test'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* Mode 2: Bulk JSON Import */
        <form onSubmit={handleBulkJsonImport} className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#1D1D1F]">Bulk Import Tests via JSON</h2>
              <p className="text-xs text-[#6E6E73]">
                Supports a single test object, multiple tests array, or a raw questions array (attached to the metadata below).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRawJson(SAMPLE_JSON)}
                className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0071E3] text-xs font-bold"
              >
                Load Sample JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(SAMPLE_JSON);
                  showNotice('ok', 'Sample JSON copied to clipboard!');
                }}
                className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold"
              >
                Copy Format
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Default Class</label>
              <select
                value={jsonClassName}
                onChange={(e) => setJsonClassName(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm font-medium outline-none"
              >
                {TEST_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Default Subject</label>
              <select
                value={jsonSubject}
                onChange={(e) => setJsonSubject(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm font-medium outline-none"
              >
                {TEST_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">
                Default Title <span className="font-normal">(if omitted in JSON)</span>
              </label>
              <input
                type="text"
                placeholder="e.g., Motion & Laws Quiz"
                value={jsonTitle}
                onChange={(e) => setJsonTitle(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-2.5 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E6E73] mb-1.5">Default Duration / Marks</label>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={1}
                  title="Duration mins"
                  value={jsonDuration}
                  onChange={(e) => setJsonDuration(Number(e.target.value) || 20)}
                  className="rounded-xl border border-gray-200 bg-[#F5F5F7] px-2.5 py-2.5 text-xs outline-none"
                />
                <input
                  type="number"
                  step="0.25"
                  title="+ Marks"
                  value={jsonPos}
                  onChange={(e) => setJsonPos(Number(e.target.value) || 1)}
                  className="rounded-xl border border-gray-200 bg-[#F5F5F7] px-2.5 py-2.5 text-xs outline-none"
                />
                <input
                  type="number"
                  step="0.25"
                  title="- Negative"
                  value={jsonNeg}
                  onChange={(e) => setJsonNeg(Math.max(0, Number(e.target.value) || 0))}
                  className="rounded-xl border border-gray-200 bg-[#F5F5F7] px-2.5 py-2.5 text-xs outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#6E6E73]">
                Paste JSON Payload or Upload `.json` File
              </label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFileUpload}
                className="text-xs text-[#6E6E73] file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
              />
            </div>

            <textarea
              rows={12}
              placeholder='Paste JSON here... Supports { "title": "...", "className": "Class 9", "subject": "Maths", "questions": [...] } OR [ { "question": "...", "options": ["A","B","C","D"], "correctIndex": 0 } ]'
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              className="w-full rounded-2xl border border-gray-200 bg-[#1D1D1F] text-emerald-300 font-mono text-xs p-4 outline-none focus:border-[#0071E3]"
            />

            {rawJson.trim() && (
              <div
                className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                  jsonPreview.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {jsonPreview.ok ? `✓ ${jsonPreview.summary}` : `⚠ ${jsonPreview.error}`}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1D1D1F] cursor-pointer">
              <input
                type="checkbox"
                checked={jsonPublished}
                onChange={(e) => setJsonPublished(e.target.checked)}
                className="w-4 h-4 accent-[#0071E3]"
              />
              Publish imported tests immediately
            </label>

            <button
              type="submit"
              disabled={saving || !rawJson.trim()}
              className="px-6 py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0062C4] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition"
            >
              {saving ? 'Importing...' : 'Import JSON Tests'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Tests Library */}
      <div className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#1D1D1F]">Published &amp; Draft Tests ({filteredTests.length})</h2>
            <p className="text-xs text-[#6E6E73]">
              Organized by Class 7–10 and Subject Folder in the Android App.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] outline-none"
            >
              <option value="All">All Classes</option>
              {TEST_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="rounded-xl border border-gray-200 bg-[#F5F5F7] px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] outline-none"
            >
              <option value="All">All Subjects</option>
              {TEST_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#6E6E73]">Loading practice tests...</div>
        ) : filteredTests.length === 0 ? (
          <div className="py-12 text-center rounded-2xl bg-[#F5F5F7] border border-dashed border-gray-300">
            <p className="text-sm font-semibold text-[#1D1D1F]">No tests created yet for this filter</p>
            <p className="text-xs text-[#6E6E73] mt-1">
              Use the One-by-One Builder or Bulk JSON Import above to add tests.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTests.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-gray-200 p-4 flex flex-col justify-between gap-3 hover:border-blue-200 transition bg-[#FAFAFC]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0071E3] text-[11px] font-bold">
                        {t.className}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 text-[11px] font-bold">
                        {t.subject}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        t.isPublished
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {t.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#1D1D1F] leading-snug">{t.title}</h3>
                  {t.chapter && <p className="text-xs text-[#6E6E73]">{t.chapter}</p>}

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E6E73] pt-1">
                    <span>📝 {t.questions.length} Qs</span>
                    <span>⏱ {t.durationMinutes} min</span>
                    <span className="text-emerald-700 font-semibold">+{t.positiveMarks}</span>
                    {t.negativeMarks > 0 && (
                      <span className="text-red-600 font-semibold">-{t.negativeMarks}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200/70">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(t)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-[#1D1D1F]"
                  >
                    {t.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditTest(t)}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-bold text-[#0071E3]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTest(t)}
                    className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-bold text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
