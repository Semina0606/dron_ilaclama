import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getIstanbulTodayString } from "@/lib/date";
import { runDailyJobs } from "@/server/jobs/daily-runner";
import { createReferenceCode } from "@/server/services/logger";
import { reportServerError } from "@/server/services/monitoring.service";

export function isAuthorizedCronRequest(request: Request): boolean {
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

  try {
    const now = new Date();
    const todayStr = getIstanbulTodayString(now);
    const summary = await runDailyJobs({ todayStr, now });

    return NextResponse.json({ ok: true, summary }, { status: 200 });
  } catch (err) {
    const referenceId = createReferenceCode();
    await reportServerError({
      referenceId,
      scope: "cron.daily",
      error: err,
    });
    return NextResponse.json(
      {
        ok: false,
        error: "Günlük zamanlı görevler çalıştırılırken beklenmeyen hata oluştu.",
        referenceId,
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
