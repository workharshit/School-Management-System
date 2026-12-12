import { escapeHtml } from './admissionReceipt';
import { formatAdminRoleLabel } from '../security/roles';

export interface StaffWelcomeEmailParams {
  name: string;
  email: string;
  role: string;
  department: string;
  designation: string;
  loginUrl: string;
}

export async function sendStaffWelcomeViaBrevo(
  params: StaffWelcomeEmailParams
): Promise<{ sent: boolean; messageId?: string; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: 'BREVO_API_KEY not configured' };
  }

  const senderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim() || 'admissions@publicschool.example.org';
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() || 'Public School Administration';
  const replyToEmail =
    process.env.BREVO_REPLY_TO?.trim() || 'admissions@publicschool.example.org';

  const roleLabel = formatAdminRoleLabel(params.role);
  const safeName = escapeHtml(params.name);
  const safeEmail = escapeHtml(params.email);
  const safeRole = escapeHtml(roleLabel);
  const safeDept = escapeHtml(params.department || 'Administration');
  const safeDesig = escapeHtml(params.designation || roleLabel);
  const safeUrl = escapeHtml(params.loginUrl);

  const subject = `Your Public School ${roleLabel} Account is Ready`;

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1D1F;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:20px;border:1px solid #E5E5EA;overflow:hidden;">
    <tr>
      <td style="padding:26px 28px;background:#1D1D1F;color:#FFFFFF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#64D2FF;">
          Public School • Staff Portal
        </div>
        <h1 style="margin:8px 0 0;font-size:20px;font-weight:700;color:#FFFFFF;">
          Welcome to the Admin Portal, ${safeName}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#3A3A3C;">
          The SuperAdmin has created your official staff portal account. You can only access the modules assigned to your role, and a 6-digit Email OTP will be sent to this address every time you sign in.
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F5F5F7;border-radius:14px;padding:16px 18px;font-size:13px;color:#1D1D1F;">
          <tr>
            <td style="padding:4px 0;color:#6E6E73;width:130px;">Login Email</td>
            <td style="padding:4px 0;font-weight:600;">${safeEmail}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#6E6E73;">Assigned Role</td>
            <td style="padding:4px 0;font-weight:700;color:#0071E3;">${safeRole}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#6E6E73;">Designation</td>
            <td style="padding:4px 0;font-weight:500;">${safeDesig} (${safeDept})</td>
          </tr>
        </table>

        <div style="margin:22px 0 10px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 26px;background:#0071E3;color:#FFFFFF;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">
            Open Admin Login &rarr;
          </a>
        </div>

        <p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#6E6E73;">
          For security, your password is shared directly by the SuperAdmin and never sent over email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textContent = [
    `Public School - Staff Portal Account Created`,
    ``,
    `Hello ${params.name},`,
    `Your account has been created by the SuperAdmin.`,
    `Email: ${params.email}`,
    `Role: ${roleLabel} (${params.designation} - ${params.department})`,
    `Login URL: ${params.loginUrl}`,
    ``,
    `Note: An Email OTP will be sent to your inbox each time you sign in.`,
  ].join('\n');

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
        to: [{ email: params.email, name: params.name }],
        replyTo: { email: replyToEmail, name: 'Public School Administration' },
        subject,
        htmlContent,
        textContent,
        tags: ['staff-account-created'],
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    const data = await res.json().catch(() => ({}));
    return { sent: true, messageId: data?.messageId };
  } catch {
    return { sent: false, reason: 'network_error' };
  }
}
