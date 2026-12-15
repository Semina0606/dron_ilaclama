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

const searchCommandPaletteHandler = safeAction({
  schema: searchInputSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input }): Promise<CommandSearchResult> => {
    const q = input.query;
    const digits = q.replace(/\D/g, "");

    const rows = await db.customer.findMany({
      where: {
        deletedAt: null,
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { region: { contains: q, mode: "insensitive" } },
          ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
        ],
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        region: true,
      },
      orderBy: { fullName: "asc" },
      take: 8,
    });

    const customers: CommandSearchCustomer[] = rows.map((item) => ({
      id: item.id,
      name: item.fullName,
      maskedContact: `${maskPhoneTR(item.phone)} · ${item.region}`,
      href: `/dashboard/customers/${item.id}`,
    }));

    return { customers };
  },
});

export async function searchCommandPaletteAction(
  rawInput: unknown,
): Promise<ActionResult<CommandSearchResult>> {
  return searchCommandPaletteHandler(rawInput);
}
