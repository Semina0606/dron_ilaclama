"use client";

import { useState, useTransition } from "react";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import { submitCustomerFeedbackAction } from "@/server/actions/spray-log.actions";
import type { PortalCompletedOperationDTO } from "@/server/services/feedback.service";

export function PortalOperationsClient({
  operations: initialOps,
}: {
  operations: PortalCompletedOperationDTO[];
}) {
  const [operations, setOperations] = useState(initialOps);
  const [activeRatingOpId, setActiveRatingOpId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [isPending, startTransition] = useTransition();

  if (operations.length === 0) {
    return null;
  }

  function handleSubmitFeedback(operationId: string) {
    startTransition(async () => {
      const res = await submitCustomerFeedbackAction({
        operationId,
        rating,
        comment: comment.trim() || undefined,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setOperations((prev) =>
        prev.map((op) =>
          op.id === operationId ? { ...op, feedback: res.data } : op,
        ),
      );
      setActiveRatingOpId(null);
      setComment("");
      setRating(5);
      toast.success("Değerlendirmeniz kaydedildi. Teşekkür ederiz!");
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-[var(--text)]">
        Tamamlanan İlaçlamalar & Fotoğraflar
      </h2>

      <div className="space-y-3">
        {operations.map((op) => (
          <article
            key={op.id}
            className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[var(--text)]">
                  {formatDateTR(op.operationDate)} · {op.fieldName} ({op.cropType})
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  <span className="tabular-nums font-semibold text-[var(--text)]">
                    {formatDecareTR(op.sprayedDecare)} dönüm
                  </span>{" "}
                  · Operatör: {op.operatorName}
                </p>
              </div>
              <a
                href={`/api/pdf/fields/${op.fieldId}/spray-logs`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
              >
                <FileText className="size-3.5" aria-hidden="true" />
                <span>Kayıt Raporu (PDF)</span>
              </a>
            </div>

            {op.sprayLogs.length > 0 ? (
              <div className="rounded-[12px] bg-[var(--surface-2)] p-3 text-xs">
                <p className="mb-1 font-semibold text-[var(--text)]">
                  Uygulanan Ürün Kayıtları
                </p>
                <ul className="space-y-1 text-[var(--text-muted)]">
                  {op.sprayLogs.map((l) => (
                    <li key={l.id} className="tabular-nums">
                      <strong className="text-[var(--text)]">{l.productName}</strong> · Doz:{" "}
                      {l.dosePerDecare}/da · Su: {l.waterPerDecare} L/da
                      {l.preHarvestDays !== null
                        ? ` · Hasat öncesi bekleme: ${l.preHarvestDays} gün`
                        : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {op.photos.length > 0 ? (
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                  <Camera className="size-3.5" aria-hidden="true" />
                  Operasyon Fotoğrafları ({op.photos.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {op.photos.map((photo, idx) => (
                    <a
                      key={photo.id}
                      href={photo.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                    >
                      <span>
                        {photo.tag === "BEFORE"
                          ? "Önce"
                          : photo.tag === "AFTER"
                            ? "Sonra"
                            : "Foto"}{" "}
                        #{idx + 1}
                      </span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="border-t border-[var(--border)] pt-3">
              {op.feedback ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 font-semibold text-[var(--primary-ink)]">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Puanınız: {op.feedback.rating}/5
                  </span>
                  {op.feedback.comment ? (
                    <span className="text-[var(--text-muted)]">
                      “{op.feedback.comment}”
                    </span>
                  ) : null}
                </div>
              ) : activeRatingOpId === op.id ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`${star} yıldız`}
                        onClick={() => setRating(star)}
                        className="inline-flex size-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)]"
                      >
                        <Star
                          className={`size-5 ${
                            star <= rating
                              ? "fill-[var(--accent-fill)] text-[var(--accent)]"
                              : "text-[var(--text-muted)]"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Hizmetle ilgili yorumunuz (opsiyonel)..."
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-11"
                      disabled={isPending}
                      onClick={() => handleSubmitFeedback(op.id)}
                    >
                      {isPending ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : null}
                      <span>Değerlendirmeyi Gönder</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-11"
                      disabled={isPending}
                      onClick={() => setActiveRatingOpId(null)}
                    >
                      Vazgeç
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    setActiveRatingOpId(op.id);
                    setRating(5);
                    setComment("");
                  }}
                >
                  <Star className="size-4" aria-hidden="true" />
                  <span>Hizmeti Değerlendir (1–5)</span>
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
