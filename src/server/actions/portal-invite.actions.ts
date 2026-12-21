"use server";

import { revalidatePath } from "next/cache";
import {
  acceptPortalInviteSchema,
  inviteCustomerPortalSchema,
} from "@/lib/validators/customer";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  acceptCustomerPortalInvite,
  createCustomerPortalInvite,
} from "@/server/services/portal-invite.service";
import * as ratelimit from "@/server/services/ratelimit.service";

const inviteCustomerPortalHandler = safeAction({
  schema: inviteCustomerPortalSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) {
      throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    }
    const result = await createCustomerPortalInvite({
      customerId: input.customerId,
      email: input.email,
      createdById: user.id,
    });
    setAudit({
      action: "CUSTOMER_PORTAL_INVITED",
      entity: "Customer",
      entityId: input.customerId,
      newData: {
        inviteId: result.inviteId,
        emailSent: result.emailSent,
        expiresAt: result.expiresAt,
      },
    });
    revalidatePath(`/dashboard/customers/${input.customerId}`);
    return result;
  },
});

export async function inviteCustomerPortalAction(rawInput: unknown): Promise<
  ActionResult<{
    inviteId: string;
    expiresAt: string;
    emailSent: boolean;
    inviteUrl: string;
  }>
> {
  return inviteCustomerPortalHandler(rawInput);
}

const acceptPortalInviteHandler = safeAction({
  schema: acceptPortalInviteSchema,
  allowPublic: true,
  handler: async ({ input, ip, setAudit }) => {
    const rateKey = `portal-invite-accept:${(ip ?? "unknown").toLowerCase()}`;
    const rate = await ratelimit.hit(rateKey, 10, 900);
    if (!rate.allowed) {
      throw new AppError(
        "RATE_LIMITED",
        "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.",
        { retryAfterSec: rate.retryAfterSec },
      );
    }

    const result = await acceptCustomerPortalInvite({
      token: input.token,
      password: input.password,
    });
    setAudit({
      action: "CUSTOMER_PORTAL_ACTIVATED",
      entity: "Customer",
      entityId: result.customerId,
      newData: { userId: result.userId },
    });
    return { ok: true as const };
  },
});

export async function acceptPortalInviteAction(
  rawInput: unknown,
): Promise<ActionResult<{ ok: true }>> {
  return acceptPortalInviteHandler(rawInput);
}
