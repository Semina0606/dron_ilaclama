import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getIstanbulTodayString } from "@/lib/date";
import { runRecurringExpensesForDate } from "@/server/services/finance-advanced.service";
import { logger } from "@/server/services/logger";

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return false;
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;

  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const todayStr = getIstanbulTodayString();
  const results: Record<string, unknown> = { date: todayStr };

  try {
    results.recurringExpenses = await runRecurringExpensesForDate(todayStr);
  } catch (err) {
    logger.error(
      { errMessage: err instanceof Error ? err.message : String(err) },
      "Cron recurringExpenses job failed",
    );
    results.recurringExpenses = { error: true };
  }

  return NextResponse.json({ ok: true, results }, { status: 200 });
}

export async function POST(request: Request) {
  return GET(request);
}
