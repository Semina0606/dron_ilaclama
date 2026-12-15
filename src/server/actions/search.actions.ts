"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { maskPhoneTR } from "@/lib/format";
import { safeAction, type ActionResult } from "@/server/action";

const searchInputSchema = z.object({
  query: z.string().trim().min(2, "En az 2 karakter girin.").max(80),
});

export interface CommandSearchCustomer {
  id: string;
  name: string;
  maskedContact: string;
  href: string;
}

export interface CommandSearchResult {
  customers: CommandSearchCustomer[];
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

const searchCommandPaletteHandler = safeAction({
  schema: searchInputSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input }): Promise<CommandSearchResult> => {
    const q = input.query;

    // Customer tablosu Faz 4'te eklenecek; simdilik aktif CUSTOMER kullanicilari aranir.
    const users = await db.user.findMany({
      where: {
        role: "CUSTOMER",
        isActive: true,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
      orderBy: { name: "asc" },
      take: 8,
    });

    const customers: CommandSearchCustomer[] = users.map((item) => ({
      id: item.id,
      name: item.name || "Müşteri",
      maskedContact: item.email.includes("@")
        ? maskEmail(item.email)
        : maskPhoneTR(item.email),
      href: "/dashboard/customers",
    }));

    return { customers };
  },
});

export async function searchCommandPaletteAction(
  rawInput: unknown,
): Promise<ActionResult<CommandSearchResult>> {
  return searchCommandPaletteHandler(rawInput);
}
