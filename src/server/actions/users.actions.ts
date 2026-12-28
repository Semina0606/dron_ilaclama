"use server";

import { revalidatePath } from "next/cache";
import {
  createUserSchema,
  toggleUserActiveSchema,
  updateOwnProfileNameSchema,
  updateUserRoleSchema,
} from "@/lib/validators/auth";
import { safeAction } from "@/server/action";
import { getEffectiveOrganizationId } from "@/server/dal/guards";
import {
  createManagedUser,
  toggleManagedUserActive,
  updateOwnProfileName,
  updateManagedUserRole,
} from "@/server/services/user-management.service";

export const createUserAction = safeAction({
  roles: ["ADMIN"],
  schema: createUserSchema,
  handler: async ({ input, user, setAudit }) => {
    const organizationId = getEffectiveOrganizationId(user);
    const created = await createManagedUser({
      organizationId,
      name: input.name,
      email: input.email,
      password: input.password,
      role: input.role,
    });
    setAudit({
      action: "USER_CREATED",
      entity: "User",
      entityId: created.id,
      newData: {
        role: created.role,
        isActive: created.isActive,
        mustChangePassword: created.mustChangePassword,
      },
    });
    revalidatePath("/dashboard/settings/users");
    return created;
  },
});

export const updateUserRoleAction = safeAction({
  roles: ["ADMIN"],
  schema: updateUserRoleSchema,
  handler: async ({ input, user, setAudit }) => {
    const result = await updateManagedUserRole({
      actorUserId: user!.id,
      targetUserId: input.userId,
      role: input.role,
    });
    setAudit({
      action: "USER_ROLE_UPDATED",
      entity: "User",
      entityId: input.userId,
      oldData: { role: result.oldRole },
      newData: { role: result.newRole },
    });
    revalidatePath("/dashboard/settings/users");
    return result;
  },
});

export const toggleUserActiveAction = safeAction({
  roles: ["ADMIN"],
  schema: toggleUserActiveSchema,
  handler: async ({ input, user, setAudit }) => {
    const result = await toggleManagedUserActive({
      actorUserId: user!.id,
      targetUserId: input.userId,
      isActive: input.isActive,
    });
    setAudit({
      action: "USER_STATUS_UPDATED",
      entity: "User",
      entityId: input.userId,
      oldData: { isActive: result.oldIsActive },
      newData: { isActive: result.newIsActive },
    });
    revalidatePath("/dashboard/settings/users");
    return result;
  },
});

export const updateOwnProfileNameAction = safeAction({
  roles: ["ADMIN", "OPERATOR"],
  schema: updateOwnProfileNameSchema,
  handler: async ({ input, user, setAudit }) => {
    const result = await updateOwnProfileName({
      userId: user!.id,
      name: input.name,
    });
    setAudit({
      action: "USER_NAME_UPDATED",
      entity: "User",
      entityId: user!.id,
      oldData: { name: result.oldName },
      newData: { name: result.name },
    });
    revalidatePath("/dashboard", "layout");
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/settings/users");
    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    return { name: result.name };
  },
});
