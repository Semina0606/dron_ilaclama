"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Loader2, MessageSquareText, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ALLOWED_TEMPLATE_VARIABLES,
  calculateSmsMetrics,
  findUnknownTemplateVariables,
  MESSAGE_TEMPLATE_KEYS,
  MESSAGE_TEMPLATE_META,
  renderMessageTemplate,
  type MessageTemplateKeyType,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import { updateMessageTemplateAction } from "@/server/actions/notification.actions";
import type { MessageTemplateDTO } from "@/server/services/notification-settings.service";

interface MessageTemplatesEditorProps {
  initialTemplates: MessageTemplateDTO[];
  businessContext: {
    companyName: string;
    phone: string;
    iban: string;
    smsSignature: string;
  };
}

const CHANNEL_LABELS: Record<NotificationChannelKey, string> = {
  SMS: "SMS",
  EMAIL: "E-posta",
  WHATSAPP_LINK: "WhatsApp",
};

export function MessageTemplatesEditor({
  initialTemplates,
  businessContext,
}: MessageTemplatesEditorProps) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [selectedKey, setSelectedKey] =
    useState<MessageTemplateKeyType>("PAYMENT_DUE_SOON");
  const [selectedChannel, setSelectedChannel] =
    useState<NotificationChannelKey>("SMS");
  const [isPending, startTransition] = useTransition();

  const activeTemplate = useMemo(
    () =>
      templates.find(
        (t) => t.key === selectedKey && t.channel === selectedChannel,
      ),
    [templates, selectedKey, selectedChannel],
  );

  const [draftSubject, setDraftSubject] = useState(
    activeTemplate?.subject ?? "",
  );
  const [draftBody, setDraftBody] = useState(activeTemplate?.body ?? "");
  const [draftActive, setDraftActive] = useState(activeTemplate?.active ?? true);

  function selectPair(
    key: MessageTemplateKeyType,
    channel: NotificationChannelKey,
  ) {
    setSelectedKey(key);
    setSelectedChannel(channel);
    const found = templates.find((t) => t.key === key && t.channel === channel);
    setDraftSubject(found?.subject ?? "");
    setDraftBody(found?.body ?? "");
    setDraftActive(found?.active ?? true);
  }

  const unknownVars = useMemo(() => {
    const bodyUnknown = findUnknownTemplateVariables(draftBody);
    const subjUnknown =
      selectedChannel === "EMAIL"
        ? findUnknownTemplateVariables(draftSubject)
        : [];
    return [...new Set([...bodyUnknown, ...subjUnknown])];
  }, [draftBody, draftSubject, selectedChannel]);

  const meta = MESSAGE_TEMPLATE_META[selectedKey];
  const previewText = useMemo(
    () =>
      renderMessageTemplate(
        draftBody,
        {
          Ad: "Ahmet Yılmaz",
          Tarih: "18.12.2026",
          Dönüm: "45,50",
          KalanTutar: "6.825,00 ₺",
          Vade: "25.12.2026",
          Firma: businessContext.companyName || "DROTAR Tarım",
          Telefon: businessContext.phone || "0 532 000 00 00",
        },
        {
          paymentIban: businessContext.iban,
          smsSignature:
            selectedChannel === "SMS" ? businessContext.smsSignature : undefined,
          includePaymentInfo: meta.isPaymentTemplate,
        },
      ),
    [draftBody, businessContext, selectedChannel, meta.isPaymentTemplate],
  );

  const smsMetrics = useMemo(
    () => calculateSmsMetrics(previewText),
    [previewText],
  );

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (unknownVars.length > 0) {
      toast.error(
        `İzin verilmeyen değişken kullanılamaz: ${unknownVars.map((v) => `{${v}}`).join(", ")}`,
      );
      return;
    }

    startTransition(async () => {
      const res = await updateMessageTemplateAction({
        key: selectedKey,
        channel: selectedChannel,
        subject: selectedChannel === "EMAIL" ? draftSubject : null,
        body: draftBody,
        active: draftActive,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setTemplates((prev) =>
        prev.map((t) =>
          t.key === res.data.key && t.channel === res.data.channel
            ? res.data
            : t,
        ),
      );
      toast.success("Mesaj şablonu kaydedildi.");
    });
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <MessageSquareText className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Mesaj Şablonları
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Yalnız izinli değişkenler kullanılabilir; ödeme şablonlarına İşletme Profili&apos;ndeki IBAN otomatik eklenir.
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <div className="space-y-1.5">
          {MESSAGE_TEMPLATE_KEYS.map((key) => {
            const itemMeta = MESSAGE_TEMPLATE_META[key];
            const active = key === selectedKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectPair(key, selectedChannel)}
                className={
                  active
                    ? "flex min-h-11 w-full flex-col items-start rounded-xl bg-[var(--primary-soft)] px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--primary-ink)]"
                    : "flex min-h-11 w-full flex-col items-start rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
                }
              >
                <span>{itemMeta.label}</span>
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {key}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["SMS", "EMAIL", "WHATSAPP_LINK"] as const).map((ch) => (
                <Button
                  key={ch}
                  type="button"
                  size="sm"
                  variant={selectedChannel === ch ? "default" : "outline"}
                  onClick={() => selectPair(selectedKey, ch)}
                >
                  {CHANNEL_LABELS[ch]}
                </Button>
              ))}
            </div>
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text)]">
              <input
                type="checkbox"
                className="size-4 accent-[var(--primary)]"
                checked={draftActive}
                onChange={(e) => setDraftActive(e.target.checked)}
              />
              <span>Şablon aktif</span>
            </label>
          </div>

          <p className="text-xs text-[var(--text-muted)]">{meta.description}</p>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              İzinli değişkenler:
            </span>
            {ALLOWED_TEMPLATE_VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setDraftBody((prev) => `${prev}{${v}}`)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-xs font-mono font-semibold text-[var(--text)] hover:border-[var(--primary)]"
              >
                {`{${v}}`}
              </button>
            ))}
          </div>

          {selectedChannel === "EMAIL" ? (
            <div className="space-y-1.5">
              <label htmlFor="templateSubject" className="text-xs font-semibold text-[var(--text)]">E-posta Konusu</label>
              <Input
                id="templateSubject"
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                maxLength={160}
                required
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="templateBody" className="text-xs font-semibold text-[var(--text)]">Mesaj İçeriği</label>
            <textarea
              id="templateBody"
              rows={5}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              aria-invalid={unknownVars.length > 0}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              required
            />
          </div>

          {unknownVars.length > 0 ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)]"
            >
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>
                Bilinmeyen değişken kaydedilemez:{" "}
                {unknownVars.map((v) => `{${v}}`).join(", ")}
              </span>
            </div>
          ) : null}

          {selectedChannel === "SMS" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-[var(--text)]">
                SMS Sayacı:{" "}
                <span className="tabular-nums">
                  {smsMetrics.charCount} karakter · {smsMetrics.segments} segment
                </span>{" "}
                ({smsMetrics.encoding})
              </span>
              <span className="text-[var(--text-muted)]">
                {smsMetrics.hasTurkishUnicode
                  ? "Türkçe karakter (ğ, ı, ş vb.) nedeniyle UCS-2 (70/67 kr.) kullanılır."
                  : "Standart GSM-7 (160/153 kr.)."}
              </span>
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Canlı Önizleme
            </p>
            <p className="whitespace-pre-line text-sm text-[var(--text)]">
              {previewText}
            </p>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isPending || unknownVars.length > 0}
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>Şablonu Kaydet</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
