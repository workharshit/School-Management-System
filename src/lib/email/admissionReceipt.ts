import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface AdmissionReceiptRecord {
  id: string;
  studentName: string;
  grade: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  dob: string;
  gender: string;
  submissionDate: string;
  status: string;
  notes?: string;
}

export function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toPdfSafeText(raw: string): string {
  return String(raw || '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

export function buildAdmissionReceiptEmail(
  record: AdmissionReceiptRecord,
  _activeSession = 'For Ongoing Session'
): {
  subject: string;
  htmlContent: string;
  textContent: string;
} {
  const safeId = escapeHtml(record.id);
  const safeStudent = escapeHtml(record.studentName);
  const safeGrade = escapeHtml(record.grade);
  const safeGuardian = escapeHtml(record.guardianName);
  const safePhone = escapeHtml(record.guardianPhone);
  const safeEmail = escapeHtml(record.guardianEmail);
  const safeDob = escapeHtml(record.dob);
  const safeDate = escapeHtml(record.submissionDate);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://publicschool.example.org').replace(/\/+$/, '');
  const subject = `Application Received: ${record.id} — Public School`;

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1D1F;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F5F5F7;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E5E5EA;box-shadow:0 12px 32px rgba(0,0,0,0.04);">
          <!-- 1. Centered Institutional Letterhead Header -->
          <tr>
            <td style="padding:36px 32px 24px;text-align:center;border-bottom:1px solid #F2F2F7;background-color:#FFFFFF;">
              <div style="display:inline-block;width:72px;height:72px;border-radius:999px;border:1px solid #E5E5EA;padding:4px;background-color:#FFFFFF;margin-bottom:14px;">
                <img src="${siteUrl}/images/logo.png" alt="Public School" width="62" height="62" style="display:block;width:62px;height:62px;border-radius:999px;object-fit:contain;margin:0 auto;" />
              </div>
              <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#0071E3;">
                Admissions Office &bull; For Ongoing Session
              </p>
              <h1 style="margin:0;font-size:24px;font-weight:700;letter-spacing:-0.4px;color:#1D1D1F;line-height:1.25;">
                Public School
              </h1>
              <p style="margin:6px 0 0;font-size:12px;color:#6E6E73;line-height:1.4;">
                123 Education Lane, Campus City
              </p>
            </td>
          </tr>

          <!-- 2. Confirmation Hero + Greeting -->
          <tr>
            <td style="padding:28px 32px 20px;">
              <div style="margin-bottom:14px;">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#ECFDF5;border:1px solid #A7F3D0;color:#047857;font-size:11px;font-weight:700;letter-spacing:0.3px;">
                  &#10003; Registration Confirmed
                </span>
              </div>
              <h2 style="margin:0 0 10px;font-size:20px;font-weight:700;letter-spacing:-0.3px;color:#1D1D1F;">
                Dear ${safeGuardian},
              </h2>
              <p style="margin:0;font-size:14px;line-height:1.65;color:#515154;">
                We have received the online admission application for <strong style="color:#1D1D1F;">${safeStudent}</strong> for admission to <strong style="color:#1D1D1F;">${safeGrade}</strong>. Your official registration receipt is enclosed below and attached as a downloadable PDF.
              </p>
            </td>
          </tr>

          <!-- 3. Apple-Wallet Style Dark Navy Form Number Pass Card -->
          <tr>
            <td style="padding:0 32px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0F172A;border-radius:18px;overflow:hidden;">
                <tr>
                  <td style="padding:22px 24px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <p style="margin:0 0 4px;font-size:10px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:#94A3B8;">
                            Official Application Form No.
                          </p>
                          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Courier New',monospace;font-size:26px;font-weight:700;letter-spacing:1px;color:#FFFFFF;">
                            ${safeId}
                          </p>
                        </td>
                        <td style="vertical-align:middle;text-align:right;">
                          <span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:#1E3A5F;border:1px solid #38BDF8;color:#7DD3FC;font-size:11px;font-weight:600;">
                            Pending Review
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 4. Clean Structured Summary Rows -->
          <tr>
            <td style="padding:0 32px 24px;">
              <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#86868B;">
                Application Summary
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #F2F2F7;">
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Applicant Name</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:600;color:#1D1D1F;text-align:right;border-bottom:1px solid #F2F2F7;">${safeStudent}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Target Grade</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:600;color:#0071E3;text-align:right;border-bottom:1px solid #F2F2F7;">${safeGrade}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Date of Birth</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:500;color:#1D1D1F;text-align:right;border-bottom:1px solid #F2F2F7;">${safeDob}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Father / Guardian</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:600;color:#1D1D1F;text-align:right;border-bottom:1px solid #F2F2F7;">${safeGuardian}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Registered Contact</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:500;color:#1D1D1F;text-align:right;border-bottom:1px solid #F2F2F7;">${safePhone}<br/><span style="font-size:12px;color:#6E6E73;">${safeEmail}</span></td>
                </tr>
                <tr>
                  <td style="padding:12px 0;font-size:13px;color:#6E6E73;border-bottom:1px solid #F2F2F7;">Submitted On</td>
                  <td style="padding:12px 0;font-size:13px;font-weight:500;color:#1D1D1F;text-align:right;border-bottom:1px solid #F2F2F7;">${safeDate}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 5. Clean Numbered Next Steps Card -->
          <tr>
            <td style="padding:0 32px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F5F5F7;border-radius:16px;">
                <tr>
                  <td style="padding:20px 22px;">
                    <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#1D1D1F;">
                      What Happens Next
                    </p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="width:24px;vertical-align:top;padding-bottom:10px;">
                          <span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:999px;background-color:#0071E3;color:#FFFFFF;font-size:11px;font-weight:700;">1</span>
                        </td>
                        <td style="font-size:13px;line-height:1.5;color:#515154;padding-bottom:10px;padding-left:8px;">
                          <strong style="color:#1D1D1F;">Application Verification:</strong> Our admissions team reviews your form within 1&ndash;2 working days.
                        </td>
                      </tr>
                      <tr>
                        <td style="width:24px;vertical-align:top;padding-bottom:10px;">
                          <span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:999px;background-color:#0071E3;color:#FFFFFF;font-size:11px;font-weight:700;">2</span>
                        </td>
                        <td style="font-size:13px;line-height:1.5;color:#515154;padding-bottom:10px;padding-left:8px;">
                          <strong style="color:#1D1D1F;">Interaction &amp; Campus Visit:</strong> You will receive a call on your registered mobile for assessment scheduling.
                        </td>
                      </tr>
                      <tr>
                        <td style="width:24px;vertical-align:top;">
                          <span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:999px;background-color:#0071E3;color:#FFFFFF;font-size:11px;font-weight:700;">3</span>
                        </td>
                        <td style="font-size:13px;line-height:1.5;color:#515154;padding-left:8px;">
                          <strong style="color:#1D1D1F;">Download Receipt &amp; Helpline:</strong> Keep the attached PDF or quote Form No. <strong style="color:#1D1D1F;">${safeId}</strong> at <strong style="color:#1D1D1F;">+1 (555) 010-2000</strong> (10 AM &ndash; 3 PM).
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 6. Centered Pill Action CTA + Quiet Footer -->
          <tr>
            <td style="padding:0 32px 32px;text-align:center;">
              <a href="${siteUrl}" style="display:inline-block;padding:12px 28px;border-radius:999px;background-color:#1D1D1F;color:#FFFFFF;font-size:13px;font-weight:600;text-decoration:none;letter-spacing:0.2px;">
                Visit School Website &rarr;
              </a>
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAFAFC;border-top:1px solid #F2F2F7;padding:20px 28px;text-align:center;font-size:11px;line-height:1.6;color:#86868B;">
              <p style="margin:0;">
                <strong style="color:#515154;">Public School</strong> &bull; 123 Education Lane, Campus City
              </p>
              <p style="margin:2px 0 0;">
                Helpline: +1 (555) 010-2000 &bull; Replies go directly to Admissions Desk (admissions@publicschool.example.org)
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textContent = [
    'Public School - Admission Application Receipt (For Ongoing Session)',
    '----------------------------------------------------------------------',
    `Dear ${record.guardianName},`,
    '',
    `Thank you for applying for admission of ${record.studentName} (${record.grade}) at Public School.`,
    '',
    `OFFICIAL FORM NO.: ${record.id}`,
    `Date of Birth: ${record.dob}`,
    `Submission Date: ${record.submissionDate}`,
    `Status: ${record.status || 'Pending'}`,
    '',
    `Your official downloadable PDF receipt is attached to this email.`,
    `Please quote Form No. (${record.id}) for status inquiries at Helpline: +1 (555) 010-2000 (10 AM - 3 PM).`,
    '',
    `Public School, 123 Education Lane, Campus City (${siteUrl})`,
  ].join('\n');

  return { subject, htmlContent, textContent };
}

async function loadSchoolLogoBytes(): Promise<Uint8Array | null> {
  try {
    const localLogoPath = path.join(process.cwd(), 'public', 'images', 'logo.png');
    if (fs.existsSync(localLogoPath)) {
      return fs.readFileSync(localLogoPath);
    }
  } catch {
    // ignore local read issues on edge/serverless
  }
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  if (siteUrl) {
    try {
      const res = await fetch(`${siteUrl}/images/logo.png`, {
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        return new Uint8Array(await res.arrayBuffer());
      }
    } catch {
      // fallback to clean text header if unreachable
    }
  }
  return null;
}

export async function generateAdmissionReceiptPdf(
  record: AdmissionReceiptRecord,
  activeSession = '2026–2027'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMonoBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const ink = rgb(0.114, 0.114, 0.122);
  const muted = rgb(0.431, 0.431, 0.451);
  const blue = rgb(0, 0.443, 0.89);
  const navy = rgb(0.059, 0.09, 0.165);
  const softBg = rgb(0.961, 0.961, 0.969);
  const borderLine = rgb(0.898, 0.906, 0.922);
  const emeraldBg = rgb(0.925, 0.992, 0.961);
  const emeraldText = rgb(0.016, 0.471, 0.341);

  const margin = 48;
  const contentWidth = width - margin * 2;
  let y = height - 48;

  // Outer receipt frame
  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: height - 56,
    borderColor: borderLine,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  // Top Header with School Logo
  const logoBytes = await loadSchoolLogoBytes();
  if (logoBytes) {
    try {
      const logoImg = await pdfDoc.embedPng(logoBytes);
      page.drawImage(logoImg, {
        x: margin,
        y: y - 54,
        width: 54,
        height: 54,
      });
    } catch {
      // ignore invalid PNG fallback
    }
  }

  const headerTextX = logoBytes ? margin + 70 : margin;
  page.drawText('ADMISSIONS OFFICE  *  FOR ONGOING SESSION', {
    x: headerTextX,
    y: y - 12,
    size: 9,
    font: fontBold,
    color: blue,
  });
  page.drawText('Public School', {
    x: headerTextX,
    y: y - 32,
    size: 20,
    font: fontBold,
    color: ink,
  });
  page.drawText('123 Education Lane, Campus City', {
    x: headerTextX,
    y: y - 48,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });

  y -= 74;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1,
    color: borderLine,
  });

  // Receipt Title + Confirmation Chip
  y -= 30;
  page.drawText('Official Admission Application Receipt', {
    x: margin,
    y,
    size: 15,
    font: fontBold,
    color: ink,
  });

  const badgeW = 136;
  page.drawRectangle({
    x: width - margin - badgeW,
    y: y - 5,
    width: badgeW,
    height: 22,
    color: emeraldBg,
    borderColor: rgb(0.655, 0.953, 0.816),
    borderWidth: 0.8,
  });
  page.drawText('REGISTRATION CONFIRMED', {
    x: width - margin - badgeW + 10,
    y: y + 2,
    size: 8.2,
    font: fontBold,
    color: emeraldText,
  });

  // Dark Navy Form Number Pass Box
  y -= 78;
  page.drawRectangle({
    x: margin,
    y,
    width: contentWidth,
    height: 64,
    color: navy,
  });
  page.drawText('OFFICIAL APPLICATION FORM NO.', {
    x: margin + 20,
    y: y + 40,
    size: 8.5,
    font: fontBold,
    color: rgb(0.58, 0.639, 0.722),
  });
  page.drawText(toPdfSafeText(record.id), {
    x: margin + 20,
    y: y + 16,
    size: 20,
    font: fontMonoBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(`STATUS: ${toPdfSafeText(record.status || 'Pending').toUpperCase()}`, {
    x: width - margin - 135,
    y: y + 26,
    size: 9.5,
    font: fontBold,
    color: rgb(0.49, 0.827, 0.988),
  });

  // Details Table
  y -= 34;
  page.drawText('SUBMITTED APPLICATION DETAILS', {
    x: margin,
    y,
    size: 9.5,
    font: fontBold,
    color: muted,
  });
  y -= 12;

  const rows: [string, string][] = [
    ['Applicant Full Name', toPdfSafeText(record.studentName)],
    ['Target Class / Grade', toPdfSafeText(record.grade)],
    ['Date of Birth', toPdfSafeText(record.dob)],
    ['Gender', toPdfSafeText(record.gender ? record.gender.toUpperCase() : '')],
    ['Father / Guardian Name', toPdfSafeText(record.guardianName)],
    ['Registered Mobile No.', toPdfSafeText(record.guardianPhone)],
    ['Registered Email Address', toPdfSafeText(record.guardianEmail)],
    ['Submission Date', toPdfSafeText(record.submissionDate)],
  ];

  const rowHeight = 28;
  rows.forEach(([label, value], idx) => {
    const rowY = y - (idx + 1) * rowHeight;
    if (idx % 2 === 0) {
      page.drawRectangle({
        x: margin,
        y: rowY,
        width: contentWidth,
        height: rowHeight,
        color: softBg,
      });
    }
    page.drawLine({
      start: { x: margin, y: rowY },
      end: { x: width - margin, y: rowY },
      thickness: 0.6,
      color: borderLine,
    });
    page.drawText(label, {
      x: margin + 12,
      y: rowY + 10,
      size: 10,
      font: fontRegular,
      color: muted,
    });
    const safeVal = value.slice(0, 52) || '-';
    const valWidth = fontBold.widthOfTextAtSize(safeVal, 10);
    page.drawText(safeVal, {
      x: width - margin - 12 - valWidth,
      y: rowY + 10,
      size: 10,
      font: fontBold,
      color: idx === 1 ? blue : ink,
    });
  });

  y -= rows.length * rowHeight + 28;

  // Notes / Address line if present
  if (record.notes) {
    const safeNotes = toPdfSafeText(record.notes).slice(0, 95);
    page.drawText('Additional Details:', {
      x: margin,
      y,
      size: 9.5,
      font: fontBold,
      color: ink,
    });
    page.drawText(safeNotes, {
      x: margin,
      y: y - 14,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y -= 36;
  }

  // Next Steps Box
  page.drawRectangle({
    x: margin,
    y: y - 82,
    width: contentWidth,
    height: 82,
    color: softBg,
    borderColor: borderLine,
    borderWidth: 0.8,
  });
  page.drawText('NEXT STEPS FOR PARENTS & GUARDIANS', {
    x: margin + 14,
    y: y - 18,
    size: 9,
    font: fontBold,
    color: ink,
  });
  page.drawText(
    '1. Application Verification: Our admissions desk reviews submitted applications within 1-2 working days.',
    { x: margin + 14, y: y - 35, size: 9, font: fontRegular, color: muted }
  );
  page.drawText(
    '2. Campus Interaction Call: You will receive a call on your registered mobile for assessment scheduling.',
    { x: margin + 14, y: y - 50, size: 9, font: fontRegular, color: muted }
  );
  page.drawText(
    `3. Helpline Support: Quote Form No. ${toPdfSafeText(record.id)} at +1 (555) 010-2000 (10:00 AM - 3:00 PM).`,
    { x: margin + 14, y: y - 65, size: 9, font: fontRegular, color: muted }
  );

  // Footer
  page.drawLine({
    start: { x: margin, y: 74 },
    end: { x: width - margin, y: 74 },
    thickness: 0.8,
    color: borderLine,
  });
  const footerSiteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://publicschool.example.org').replace(/\/+$/, '');
  page.drawText(`System-generated official receipt * ${footerSiteUrl}`, {
    x: margin,
    y: 54,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText('Admissions Secretariat', {
    x: width - margin - 110,
    y: 54,
    size: 8.5,
    font: fontBold,
    color: ink,
  });

  return pdfDoc.save();
}

export async function sendAdmissionReceiptViaBrevo(
  record: AdmissionReceiptRecord,
  activeSession = '2026–2027'
): Promise<{ sent: boolean; pdfAttached: boolean; messageId?: string; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, pdfAttached: false, reason: 'BREVO_API_KEY not configured' };
  }

  const senderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim() || 'admissions@publicschool.example.org';
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() || 'Public School Admissions';
  const replyToEmail =
    process.env.BREVO_REPLY_TO?.trim() || 'admissions@publicschool.example.org';

  const { subject, htmlContent, textContent } = buildAdmissionReceiptEmail(record, activeSession);

  let attachments: { name: string; content: string }[] | undefined;
  let pdfAttached = false;
  try {
    const pdfBytes = await generateAdmissionReceiptPdf(record, activeSession);
    attachments = [
      {
        name: `Admission-Receipt-${toPdfSafeText(record.id) || 'Form'}.pdf`,
        content: Buffer.from(pdfBytes).toString('base64'),
      },
    ];
    pdfAttached = true;
  } catch (pdfErr) {
    console.warn('[brevo] PDF receipt generation skipped:', pdfErr);
  }

  try {
    const payload: Record<string, any> = {
      sender: { name: senderName, email: senderEmail },
      to: [{ email: record.guardianEmail, name: record.guardianName }],
      replyTo: { email: replyToEmail, name: 'Public School Admissions Desk' },
      subject,
      htmlContent,
      textContent,
      tags: ['admission-receipt'],
    };
    if (attachments) {
      payload.attachment = attachments;
    }

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[brevo] sendAdmissionReceipt failed:', res.status, errText);
      return { sent: false, pdfAttached: false, reason: `HTTP ${res.status}` };
    }

    const data = await res.json().catch(() => ({}));
    return { sent: true, pdfAttached, messageId: data?.messageId };
  } catch (err) {
    console.warn('[brevo] sendAdmissionReceipt error:', err);
    return { sent: false, pdfAttached: false, reason: 'network_error' };
  }
}
