import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { firebaseConfig } from '@/lib/firebase/config';
import { sendAdmissionReceiptViaBrevo } from '@/lib/email/admissionReceipt';
import {
  checkAndReserveEmailDispatch,
  isAllowedAdmissionOrigin,
} from '@/lib/security/admissionGuard';

const rateMap = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    rateMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_PER_WINDOW) return false;
  entry.count += 1;
  return true;
}

function sanitizeText(val: string, maxLen = 200): string {
  return val
    .replace(/<[^>]*>?/gm, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

const schema = z.object({
  applicantName: z.string().min(2).max(100),
  dob: z.string().min(4).max(20),
  gender: z.enum(['male', 'female', 'other']),
  gradeAppliedFor: z.string().min(1).max(30),
  previousSchool: z.string().max(120).optional().default(''),
  guardianName: z.string().min(2).max(100),
  guardianContact: z.string().regex(/^[0-9+ -]{10,15}$/),
  guardianEmail: z.string().email().max(120),
  address: z.string().min(5).max(250),
  activeSession: z.string().max(30).optional(),
  website: z.string().max(0).optional(), // Honeypot anti-bot field
});

export async function POST(req: NextRequest) {
  try {
    if (
      !isAllowedAdmissionOrigin({
        origin: req.headers.get('origin'),
        referer: req.headers.get('referer'),
        host: req.headers.get('host'),
        secFetchSite: req.headers.get('sec-fetch-site'),
      })
    ) {
      return NextResponse.json(
        { ok: false, error: 'Unauthorized request origin.' },
        { status: 403 }
      );
    }

    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { ok: false, error: 'Too many applications submitted. Please wait 15 minutes and try again.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    if (body?.website) {
      // Bot triggered honeypot
      return NextResponse.json({ ok: false, error: 'Invalid submission.' }, { status: 400 });
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Please check all required fields and enter valid details.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const guardRes = checkAndReserveEmailDispatch(d.guardianEmail);
    if (!guardRes.allowed && guardRes.reason === 'blocked_domain') {
      return NextResponse.json(
        { ok: false, error: "Please enter a parent or guardian's personal email address." },
        { status: 400 }
      );
    }
    if (!guardRes.allowed && guardRes.reason === 'cooldown') {
      return NextResponse.json(
        {
          ok: false,
          error:
            'An application for this email was already submitted recently. Please check your inbox or wait 15 minutes.',
        },
        { status: 429 }
      );
    }

    const generatedId = `APP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
    const submissionDate = new Date().toISOString().split('T')[0];

    const record = {
      id: generatedId,
      studentName: sanitizeText(d.applicantName, 100),
      grade: sanitizeText(d.gradeAppliedFor, 30),
      guardianName: sanitizeText(d.guardianName, 100),
      guardianPhone: sanitizeText(d.guardianContact, 20),
      guardianEmail: sanitizeText(d.guardianEmail, 120),
      parentName: sanitizeText(d.guardianName, 100),
      parentPhone: sanitizeText(d.guardianContact, 20),
      parentEmail: sanitizeText(d.guardianEmail, 120),
      dob: sanitizeText(d.dob, 20),
      gender: d.gender,
      submissionDate,
      status: 'Pending',
      notes: `Previous school: ${sanitizeText(d.previousSchool || 'None', 120)}. Address: ${sanitizeText(d.address, 250)}`,
    };

    const fsRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/applications?documentId=${encodeURIComponent(generatedId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            id: { stringValue: record.id },
            studentName: { stringValue: record.studentName },
            grade: { stringValue: record.grade },
            guardianName: { stringValue: record.guardianName },
            guardianPhone: { stringValue: record.guardianPhone },
            guardianEmail: { stringValue: record.guardianEmail },
            parentName: { stringValue: record.parentName },
            parentPhone: { stringValue: record.parentPhone },
            parentEmail: { stringValue: record.parentEmail },
            dob: { stringValue: record.dob },
            gender: { stringValue: record.gender },
            submissionDate: { stringValue: record.submissionDate },
            status: { stringValue: 'Pending' },
            notes: { stringValue: record.notes },
          },
        }),
      }
    );

    if (!fsRes.ok) {
      const errText = await fsRes.text().catch(() => '');
      console.warn('[api/admissions] Firestore create failed:', fsRes.status, errText);
    }

    const emailRes = guardRes.allowed
      ? await sendAdmissionReceiptViaBrevo(
          record,
          sanitizeText(d.activeSession || 'For Ongoing Session', 30)
        )
      : { sent: false, pdfAttached: false };

    return NextResponse.json({
      ok: true,
      id: generatedId,
      record,
      emailSent: emailRes.sent,
      pdfAttached: emailRes.pdfAttached,
    });
  } catch (err) {
    console.error('[api/admissions] error:', err);
    return NextResponse.json(
      { ok: false, error: 'Unable to process application right now.' },
      { status: 500 }
    );
  }
}
