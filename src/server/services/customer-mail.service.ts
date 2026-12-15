import { Resend } from "resend";
import { logger } from "@/server/services/logger";

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getResendClient(): { client: Resend; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const from =
    process.env.MAIL_FROM?.trim() || "DROTAR <noreply@drotar.local>";
  return { client: new Resend(apiKey), from };
}

export interface PortalInviteEmailParams {
  to: string;
  customerName: string;
  inviteUrl: string;
  expiresInHours: number;
}

export async function sendPortalInviteEmail(
  params: PortalInviteEmailParams,
): Promise<{ sent: boolean }> {
  const mailer = getResendClient();
  if (!mailer) {
    logger.info(
      { event: "mail_skipped_no_api_key", template: "portal_invite" },
      "RESEND_API_KEY tanımlı olmadığı için portal davet e-postası gönderilmedi.",
    );
    return { sent: false };
  }

  const safeName = escapeHtml(params.customerName || "Değerli Müşterimiz");
  const safeUrl = escapeHtml(params.inviteUrl);
  const subject = "DROTAR — Müşteri Portalı Davetiniz";

  const text = [
    `Merhaba ${params.customerName || "Değerli Müşterimiz"},`,
    "",
    "DROTAR Müşteri Portalına davet edildiniz. Portaldan tarlalarınız için ilaçlama randevusu talep edebilir ve durumunu takip edebilirsiniz.",
    `Şifrenizi belirlemek için tek kullanımlık bağlantınız (${params.expiresInHours} saat geçerli):`,
    params.inviteUrl,
  ].join("\n");

  const html = `<!doctype html>
<html lang="tr">
  <body style="font-family: Inter, Arial, sans-serif; background:#F8FAFC; color:#0F172A; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:28px;">
      <p style="font-weight:800; letter-spacing:0.08em; color:#15803D; margin:0 0 16px;">DROTAR</p>
      <h1 style="font-size:20px; margin:0 0 12px;">Müşteri Portalına Hoş Geldiniz</h1>
      <p style="margin:0 0 16px; line-height:1.6;">Merhaba ${safeName}, DROTAR Müşteri Portalı hesabınızı etkinleştirip şifrenizi belirlemek için aşağıdaki düğmeye tıklayın.</p>
      <p style="margin:0 0 20px; line-height:1.6;">Bu bağlantı tek kullanımlıktır ve <strong>${params.expiresInHours} saat</strong> boyunca geçerlidir.</p>
      <p style="margin:0 0 24px;">
        <a href="${safeUrl}" style="display:inline-block; background:#15803D; color:#FFFFFF; text-decoration:none; padding:12px 20px; border-radius:10px; font-weight:600;">
          Şifremi Belirle ve Giriş Yap
        </a>
      </p>
    </div>
  </body>
</html>`;

  const result = await mailer.client.emails.send({
    from: mailer.from,
    to: params.to,
    subject,
    text,
    html,
  });

  if (result.error) {
    logger.error(
      { template: "portal_invite", errName: result.error.name },
      "Portal davet e-postası gönderilemedi.",
    );
    return { sent: false };
  }

  return { sent: true };
}

export interface AppointmentStatusEmailParams {
  to: string;
  customerName: string;
  statusLabel: string;
  dateLabel: string;
  timeSlotLabel: string;
  fieldName?: string | null;
  note?: string | null;
}

export async function sendAppointmentStatusEmail(
  params: AppointmentStatusEmailParams,
): Promise<{ sent: boolean }> {
  const mailer = getResendClient();
  if (!mailer) {
    logger.info(
      { event: "mail_skipped_no_api_key", template: "appointment_status" },
      "RESEND_API_KEY tanımlı olmadığı için randevu durum e-postası gönderilmedi.",
    );
    return { sent: false };
  }

  const safeName = escapeHtml(params.customerName || "Değerli Müşterimiz");
  const safeStatus = escapeHtml(params.statusLabel);
  const safeDate = escapeHtml(params.dateLabel);
  const safeSlot = escapeHtml(params.timeSlotLabel);
  const safeField = params.fieldName ? escapeHtml(params.fieldName) : null;
  const safeNote = params.note ? escapeHtml(params.note) : null;
  const subject = `DROTAR — Randevu Durumu: ${params.statusLabel}`;

  const textLines = [
    `Merhaba ${params.customerName || "Değerli Müşterimiz"},`,
    "",
    `İlaçlama randevunuzun durumu güncellendi: ${params.statusLabel}`,
    `Tarih: ${params.dateLabel} (${params.timeSlotLabel})`,
    ...(params.fieldName ? [`Tarla: ${params.fieldName}`] : []),
    ...(params.note ? [`Açıklama: ${params.note}`] : []),
  ];

  const html = `<!doctype html>
<html lang="tr">
  <body style="font-family: Inter, Arial, sans-serif; background:#F8FAFC; color:#0F172A; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:28px;">
      <p style="font-weight:800; letter-spacing:0.08em; color:#15803D; margin:0 0 16px;">DROTAR</p>
      <h1 style="font-size:20px; margin:0 0 12px;">Randevu Bilgilendirmesi</h1>
      <p style="margin:0 0 16px; line-height:1.6;">Merhaba ${safeName}, randevunuzun güncel durumu aşağıdadır:</p>
      <ul style="margin:0 0 16px; padding-left:18px; line-height:1.7;">
        <li><strong>Durum:</strong> ${safeStatus}</li>
        <li><strong>Tarih:</strong> ${safeDate} (${safeSlot})</li>
        ${safeField ? `<li><strong>Tarla:</strong> ${safeField}</li>` : ""}
        ${safeNote ? `<li><strong>Not:</strong> ${safeNote}</li>` : ""}
      </ul>
    </div>
  </body>
</html>`;

  const result = await mailer.client.emails.send({
    from: mailer.from,
    to: params.to,
    subject,
    text: textLines.join("\n"),
    html,
  });

  if (result.error) {
    logger.error(
      { template: "appointment_status", errName: result.error.name },
      "Randevu durum e-postası gönderilemedi.",
    );
    return { sent: false };
  }

  return { sent: true };
}
