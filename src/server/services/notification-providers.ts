import crypto from "node:crypto";
import { Resend } from "resend";
import { logger } from "@/server/services/logger";

export interface SmsSendResult {
  providerRef: string;
}

export interface SmsProvider {
  readonly name: string;
  sendSms(params: { to: string; message: string }): Promise<SmsSendResult>;
  checkBalance?(): Promise<number | null>;
}

export interface EmailSendResult {
  providerRef: string;
}

export interface EmailProvider {
  readonly name: string;
  sendEmail(params: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<EmailSendResult>;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildNotificationEmailHtml(
  subject: string,
  textBody: string,
): string {
  const safeSubject = escapeHtml(subject);
  const paragraphs = textBody
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px; line-height:1.6;">${escapeHtml(p).replaceAll("\n", "<br/>")}</p>`)
    .join("");

  return `<!doctype html>
<html lang="tr">
  <body style="font-family: Inter, Arial, sans-serif; background:#F8FAFC; color:#0F172A; padding:24px;">
    <div style="max-width:540px; margin:0 auto; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:28px;">
      <p style="font-weight:800; letter-spacing:0.08em; color:#15803D; margin:0 0 16px;">DROTAR</p>
      <h1 style="font-size:18px; margin:0 0 16px;">${safeSubject}</h1>
      ${paragraphs}
    </div>
  </body>
</html>`;
}

export class ConsoleSmsProvider implements SmsProvider {
  readonly name = "console";

  async sendSms(params: { to: string; message: string }): Promise<SmsSendResult> {
    const ref = `console-sms-${crypto.randomUUID().slice(0, 8)}`;
    logger.info(
      {
        event: "sms_console_simulated",
        providerRef: ref,
        length: params.message.length,
        recipientSuffix: params.to.slice(-4),
      },
      "Dev/konsol SMS simülasyonu (gerçek SMS gönderilmedi).",
    );
    return { providerRef: ref };
  }

  async checkBalance(): Promise<number | null> {
    return null;
  }
}

export class NetgsmSmsProvider implements SmsProvider {
  readonly name = "netgsm";

  constructor(
    private readonly usercode: string,
    private readonly password: string,
    private readonly msgheader: string,
  ) {}

  async sendSms(params: { to: string; message: string }): Promise<SmsSendResult> {
    const digits = params.to.replace(/\D/g, "");
    const gsmno = digits.startsWith("90") ? digits : `90${digits.replace(/^0/, "")}`;
    const body = new URLSearchParams({
      usercode: this.usercode,
      password: this.password,
      gsmno,
      message: params.message,
      msgheader: this.msgheader,
      dil: "TR",
    });

    const response = await fetch("https://api.netgsm.com.tr/sms/send/get", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(10000),
    });

    const text = (await response.text()).trim();
    if (!response.ok) {
      throw new Error(`Netgsm HTTP hatası: ${response.status}`);
    }
    // Netgsm basarili donus: "00 <bulkid>" veya "01 <bulkid>" / "02 <bulkid>"
    const parts = text.split(/\s+/);
    const code = parts[0] ?? "";
    if (code === "00" || code === "01" || code === "02") {
      return { providerRef: parts[1] ?? `netgsm-${Date.now()}` };
    }
    throw new Error(`Netgsm SMS hatası (kod: ${code || "bilinmiyor"})`);
  }

  async checkBalance(): Promise<number | null> {
    try {
      const body = new URLSearchParams({
        usercode: this.usercode,
        password: this.password,
        stession: "1",
      });
      const response = await fetch("https://api.netgsm.com.tr/balance/list/get", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return null;
      const text = (await response.text()).trim();
      const firstNum = Number.parseFloat(text.split(/\s+/)[0] ?? "");
      return Number.isFinite(firstNum) ? Math.floor(firstNum) : null;
    } catch {
      return null;
    }
  }
}

export class ConsoleEmailProvider implements EmailProvider {
  readonly name = "console";

  async sendEmail(params: {
    to: string;
    subject: string;
    text: string;
  }): Promise<EmailSendResult> {
    const ref = `console-mail-${crypto.randomUUID().slice(0, 8)}`;
    logger.info(
      {
        event: "email_console_simulated",
        providerRef: ref,
        subject: params.subject,
        length: params.text.length,
      },
      "Dev/konsol e-posta simülasyonu (gerçek e-posta gönderilmedi).",
    );
    return { providerRef: ref };
  }
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly from: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async sendEmail(params: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<EmailSendResult> {
    const result = await this.client.emails.send({
      from: this.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html ?? buildNotificationEmailHtml(params.subject, params.text),
    });

    if (result.error) {
      throw new Error(`Resend e-posta hatası: ${result.error.name}`);
    }

    return { providerRef: result.data?.id ?? `resend-${Date.now()}` };
  }
}

let smsOverride: SmsProvider | null = null;
let emailOverride: EmailProvider | null = null;

export function setNotificationProvidersForTests(providers: {
  sms?: SmsProvider | null;
  email?: EmailProvider | null;
}): void {
  if ("sms" in providers) smsOverride = providers.sms ?? null;
  if ("email" in providers) emailOverride = providers.email ?? null;
}

export function getSmsProvider(): SmsProvider {
  if (smsOverride) return smsOverride;

  const isProd = process.env.NODE_ENV === "production";
  const providerType = process.env.SMS_PROVIDER ?? "console";
  if (isProd && providerType === "netgsm") {
    const usercode = process.env.NETGSM_USERCODE?.trim();
    const password = process.env.NETGSM_PASSWORD?.trim();
    const msgheader = process.env.NETGSM_MSGHEADER?.trim();
    if (usercode && password && msgheader) {
      return new NetgsmSmsProvider(usercode, password, msgheader);
    }
    logger.warn(
      { event: "sms_netgsm_missing_creds" },
      "Netgsm kimlik bilgileri eksik; konsol sürücüsüne düşülüyor.",
    );
  }
  return new ConsoleSmsProvider();
}

export function getEmailProvider(): EmailProvider {
  if (emailOverride) return emailOverride;

  const isProd = process.env.NODE_ENV === "production";
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.MAIL_FROM?.trim() || "DROTAR <noreply@drotar.local>";
  if (isProd && apiKey) {
    return new ResendEmailProvider(apiKey, from);
  }
  return new ConsoleEmailProvider();
}

export function verifySmsWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || secret.length < 16 || !signatureHeader) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const cleanSig = signatureHeader.trim().replace(/^sha256=/i, "");
  const a = Buffer.from(cleanSig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}
