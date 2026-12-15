import { Resend } from "resend";
import { logger } from "@/server/services/logger";

export interface PasswordResetEmailParams {
  to: string;
  name: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface NewDeviceLoginEmailParams {
  to: string;
  name: string;
  ipAddress: string | null;
  userAgent: string | null;
  loginAt: Date;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatIstanbulDateTime(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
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

export async function sendSystemAlertEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean }> {
  const mailer = getResendClient();
  if (!mailer) {
    logger.warn(
      { event: "mail_skipped_no_api_key", template: "system_alert" },
      "RESEND_API_KEY tanımlı olmadığı için sistem uyarı e-postası gönderilmedi.",
    );
    return { sent: false };
  }

  await mailer.client.emails.send({
    from: mailer.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
  });
  return { sent: true };
}

export async function sendPasswordResetEmail(
  params: PasswordResetEmailParams,
): Promise<{ sent: boolean }> {
  const mailer = getResendClient();
  if (!mailer) {
    logger.warn(
      { event: "mail_skipped_no_api_key", template: "password_reset" },
      "RESEND_API_KEY tanımlı olmadığı için şifre sıfırlama e-postası gönderilmedi.",
    );
    return { sent: false };
  }

  const safeName = escapeHtml(params.name || "Kullanıcı");
  const safeUrl = escapeHtml(params.resetUrl);
  const subject = "DROTAR — Şifre Sıfırlama Talebi";

  const text = [
    `Merhaba ${params.name || "Kullanıcı"},`,
    "",
    "DROTAR hesabınız için şifre sıfırlama talebi aldık.",
    `Aşağıdaki bağlantı ${params.expiresInMinutes} dakika boyunca ve yalnızca bir kez geçerlidir:`,
    params.resetUrl,
    "",
    "Bu talebi siz oluşturmadıysanız bu e-postayı dikkate almayın.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="tr">
  <body style="font-family: Inter, Arial, sans-serif; background:#F8FAFC; color:#0F172A; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:28px;">
      <p style="font-weight:800; letter-spacing:0.08em; color:#15803D; margin:0 0 16px;">DROTAR</p>
      <h1 style="font-size:20px; margin:0 0 12px;">Şifre Sıfırlama Talebi</h1>
      <p style="margin:0 0 16px; line-height:1.6;">Merhaba ${safeName}, hesabınız için şifre sıfırlama talebi aldık.</p>
      <p style="margin:0 0 20px; line-height:1.6;">Bağlantı <strong>${params.expiresInMinutes} dakika</strong> boyunca ve tek kullanımlık olarak geçerlidir:</p>
      <p style="margin:0 0 24px;">
        <a href="${safeUrl}" style="display:inline-block; background:#15803D; color:#FFFFFF; text-decoration:none; padding:12px 20px; border-radius:10px; font-weight:600;">
          Şifremi Sıfırla
        </a>
      </p>
      <p style="font-size:13px; color:#475569; margin:0;">Bu talebi siz oluşturmadıysanız şifreniz değişmeden kalacaktır.</p>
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
      { template: "password_reset", errName: result.error.name },
      "Şifre sıfırlama e-postası gönderilemedi.",
    );
    return { sent: false };
  }

  return { sent: true };
}

export async function sendNewDeviceLoginEmail(
  params: NewDeviceLoginEmailParams,
): Promise<{ sent: boolean }> {
  const mailer = getResendClient();
  if (!mailer) {
    logger.info(
      { event: "mail_skipped_no_api_key", template: "new_device_login" },
      "RESEND_API_KEY tanımlı olmadığı için yeni cihaz bilgilendirmesi gönderilmedi.",
    );
    return { sent: false };
  }

  const safeName = escapeHtml(params.name || "Kullanıcı");
  const safeIp = escapeHtml(params.ipAddress ?? "Bilinmiyor");
  const safeDevice = escapeHtml(
    (params.userAgent ?? "Bilinmeyen cihaz").slice(0, 180),
  );
  const formattedDate = formatIstanbulDateTime(params.loginAt);
  const subject = "DROTAR — Yeni Cihazdan Giriş Yapıldı";

  const text = [
    `Merhaba ${params.name || "Kullanıcı"},`,
    "",
    `DROTAR hesabınıza yeni bir cihaz veya IP adresinden giriş yapıldı (${formattedDate}).`,
    `IP adresi: ${params.ipAddress ?? "Bilinmiyor"}`,
    `Cihaz bilgisi: ${(params.userAgent ?? "Bilinmeyen cihaz").slice(0, 180)}`,
    "",
    "Bu giriş size ait değilse hemen şifrenizi değiştirin ve tüm oturumları kapatın.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="tr">
  <body style="font-family: Inter, Arial, sans-serif; background:#F8FAFC; color:#0F172A; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:28px;">
      <p style="font-weight:800; letter-spacing:0.08em; color:#15803D; margin:0 0 16px;">DROTAR</p>
      <h1 style="font-size:20px; margin:0 0 12px;">Yeni Cihazdan Giriş Bildirimi</h1>
      <p style="margin:0 0 16px; line-height:1.6;">Merhaba ${safeName}, hesabınıza yeni bir cihaz veya IP adresinden giriş yapıldı.</p>
      <ul style="margin:0 0 20px; padding-left:18px; line-height:1.7;">
        <li><strong>Tarih:</strong> ${escapeHtml(formattedDate)}</li>
        <li><strong>IP Adresi:</strong> ${safeIp}</li>
        <li><strong>Cihaz:</strong> ${safeDevice}</li>
      </ul>
      <p style="font-size:13px; color:#991B1B; margin:0;">Bu giriş size ait değilse derhal şifrenizi değiştirin ve Güvenlik ayarlarından diğer oturumları kapatın.</p>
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
      { template: "new_device_login", errName: result.error.name },
      "Yeni cihaz giriş bildirimi gönderilemedi.",
    );
    return { sent: false };
  }

  return { sent: true };
}
