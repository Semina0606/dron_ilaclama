import crypto from "node:crypto";
import { headers } from "next/headers";
import type { z } from "zod";
import {
  AuthError,
  requireRole,
  requireUser,
  type Role,
  type SessionUser,
} from "@/server/dal/guards";
import { logAudit, type AuditLogInput } from "@/server/services/audit.service";
import {
  createReferenceCode,
  createRequestLogger,
} from "@/server/services/logger";
import { reportServerError } from "@/server/services/monitoring.service";

export type ActionErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "NOT_FOUND"
  | "INTERNAL";

export interface ActionError {
  code: ActionErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
  referenceId?: string;
  retryAfterSec?: number;
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export class AppError extends Error {
  readonly code: Exclude<ActionErrorCode, "INTERNAL">;
  readonly retryAfterSec?: number;

  constructor(
    code: Exclude<ActionErrorCode, "INTERNAL">,
    message: string,
    options?: { retryAfterSec?: number },
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.retryAfterSec = options?.retryAfterSec;
  }
}

export interface ActionAuditRecord {
  action: string;
  entity: string;
  entityId: string;
  oldData?: unknown;
  newData?: unknown;
}

export interface SafeActionContext<TInput> {
  input: TInput;
  user: SessionUser | null;
  ip: string | null;
  requestId: string;
  setAudit: (entry: ActionAuditRecord) => void;
}

export interface SafeActionAuditConfig<TInput, TOutput> {
  action: string;
  entity: string;
  getEntityId: (input: TInput, output: TOutput) => string;
  getOldData?: (input: TInput, output: TOutput) => unknown;
  getNewData?: (input: TInput, output: TOutput) => unknown;
}

export interface SafeActionOptions<TSchema extends z.ZodType, TOutput> {
  schema: TSchema;
  roles?: readonly Role[];
  allowPublic?: boolean;
  audit?: SafeActionAuditConfig<NoInfer<z.infer<TSchema>>, NoInfer<TOutput>>;
  handler: (
    ctx: SafeActionContext<NoInfer<z.infer<TSchema>>>,
  ) => Promise<TOutput>;
}

async function resolveRequestMeta(): Promise<{
  ip: string | null;
  requestId: string;
}> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() ?? hdrs.get("x-real-ip");
    const requestId = hdrs.get("x-request-id") ?? crypto.randomUUID();
    return { ip: ip ?? null, requestId };
  } catch {
    return { ip: null, requestId: crypto.randomUUID() };
  }
}

function collectFieldErrors(
  issues: z.core.$ZodIssue[],
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    const list = fieldErrors[key] ?? [];
    list.push(issue.message);
    fieldErrors[key] = list;
  }
  return fieldErrors;
}

export function safeAction<TSchema extends z.ZodType, TOutput>(
  options: SafeActionOptions<TSchema, TOutput>,
): (rawInput: unknown) => Promise<ActionResult<TOutput>> {
  return async (rawInput: unknown): Promise<ActionResult<TOutput>> => {
    const { ip, requestId } = await resolveRequestMeta();
    const reqLog = createRequestLogger(requestId);

    try {
      let user: SessionUser | null = null;
      if (!options.allowPublic) {
        user = options.roles
          ? await requireRole(options.roles)
          : await requireUser();
      }

      const parsed = options.schema.safeParse(rawInput);
      if (!parsed.success) {
        return {
          ok: false,
          error: {
            code: "VALIDATION",
            message: "Girdi bilgileri geçersiz. Lütfen alanları kontrol edin.",
            fieldErrors: collectFieldErrors(parsed.error.issues),
          },
        };
      }

      const pendingAudits: ActionAuditRecord[] = [];
      const data = await options.handler({
        input: parsed.data,
        user,
        ip,
        requestId,
        setAudit(entry) {
          pendingAudits.push(entry);
        },
      });

      for (const entry of pendingAudits) {
        await logAudit({
          userId: user?.id ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          oldData: entry.oldData,
          newData: entry.newData,
          ip,
        });
      }

      if (options.audit) {
        const auditEntry: AuditLogInput = {
          userId: user?.id ?? null,
          action: options.audit.action,
          entity: options.audit.entity,
          entityId: options.audit.getEntityId(parsed.data, data),
          oldData: options.audit.getOldData?.(parsed.data, data),
          newData: options.audit.getNewData?.(parsed.data, data),
          ip,
        };
        await logAudit(auditEntry);
      }

      return { ok: true, data };
    } catch (err) {
      if (err instanceof AuthError) {
        return {
          ok: false,
          error: { code: err.code, message: err.message },
        };
      }

      if (err instanceof AppError) {
        return {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
            ...(err.retryAfterSec !== undefined
              ? { retryAfterSec: err.retryAfterSec }
              : {}),
          },
        };
      }

      const referenceId = createReferenceCode();
      reqLog.error(
        {
          referenceId,
          errName: err instanceof Error ? err.name : "UnknownError",
          errMessage: err instanceof Error ? err.message : String(err),
        },
        "safeAction unexpected error",
      );
      void reportServerError({
        referenceId,
        scope: "safeAction",
        error: err,
        context: { requestId },
      });

      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message:
            "İşlem sırasında beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.",
          referenceId,
        },
      };
    }
  };
}
