import { escapeHtml } from './admissionReceipt';
import { formatAdminRoleLabel } from '../security/roles';

export interface AdminOtpEmailParams {
  email: string;
  role: string;
  otp: string;
  expiresMinutes?: number;
}

export function buildAdminOtpEmail(params: AdminOtpEmailParams): {
  subject: string;
  htmlContent: string;
  textContent: string;
} {
  const expiresMinutes = params.expiresMinutes ?? 5;
  const safeOtp = escapeHtml(params.otp);
  const safeEmail = escapeHtml(params.email);
  const safeRole = escapeHtml(formatAdminRoleLabel(params.role));

  const subject = `${params.otp} is your Public School Admin Login OTP`;

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1D1F;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:20px;border:1px solid #E5E5EA;overflow:hidden;">
    <tr>
      <td style="padding:28px 28px 20px;background:#1D1D1F;color:#FFFFFF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#64D2FF;">
          Public School • Security Verification
        </div>
        <h1 style="margin:8px 0 0;font-size:21px;font-weight:700;line-height:1.3;color:#FFFFFF;">
          Admin Portal Login OTP
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#3A3A3C;">
          A sign-in attempt was verified with your password for <strong>${safeEmail}</strong> (${safeRole}). Enter this 6-digit verification code to unlock your Admin session:
        </p>

        <div style="margin:22px 0;padding:18px 20px;background:#F5F5F7;border:1px solid #E5E5EA;border-radius:14px;text-align:center;">
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:#0071E3;padding-left:10px;">
            ${safeOtp}
          </div>
          <div style="margin-top:8px;font-size:12px;color:#6E6E73;font-weight:500;">
            Valid for ${expiresMinutes} minutes • Single use only
          </div>
        </div>

        <p style="margin:0;font-size:12.5px;line-height:1.6;color:#6E6E73;">
          Never share this OTP with anyone. If you did not try to sign in to the Public School Admin portal, please ignore this email and change your password immediately.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#FAFAFC;border-top:1px solid #F0F0F4;font-size:11px;color:#86868B;">
        Public School • 123 Education Lane, Campus City
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textContent = [
    `Public School - Admin Portal Login OTP`,
    ``,
    `Account: ${params.email} (${formatAdminRoleLabel(params.role)})`,
    `Your 6-digit verification code: ${params.otp}`,
    `Valid for ${expiresMinutes} minutes (single use only).`,
    ``,
    `Never share this code with anyone. If you did not attempt to sign in, change your password immediately.`,
  ].join('\n');

  return { subject, htmlContent, textContent };
}

export async function sendAdminOtpViaBrevo(
  params: AdminOtpEmailParams
): Promise<{ sent: boolean; messageId?: string; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: 'BREVO_API_KEY not configured' };
  }

  const senderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim() || 'admissions@publicschool.example.org';
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() || 'Public School Security';
  const replyToEmail =
    process.env.BREVO_REPLY_TO?.trim() || 'support@publicschool.example.org';

  const { subject, htmlContent, textContent } = buildAdminOtpEmail(params);

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: params.email }],
        replyTo: { email: replyToEmail, name: 'Public School Support' },
        subject,
        htmlContent,
        textContent,
        tags: ['admin-login-otp'],
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[brevo] sendAdminOtp failed:', res.status, errText);
      return { sent: false, reason: `HTTP ${res.status}` };
    }

    const data = await res.json().catch(() => ({}));
    return { sent: true, messageId: data?.messageId };
  } catch (err) {
    console.warn('[brevo] sendAdminOtp error:', err);
    return { sent: false, reason: 'network_error' };
  }
}
