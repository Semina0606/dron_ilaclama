import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CreateUserDialog } from "@/components/settings/create-user-dialog";
import { UsersManager } from "@/components/settings/users-manager";
import { getCurrentUser, getEffectiveOrganizationId } from "@/server/dal/guards";
import { listManagedUsers } from "@/server/services/user-management.service";

export const metadata: Metadata = {
  title: "Kullanıcı Yönetimi",
};

interface UsersSettingsPageProps {
  searchParams: Promise<{ page?: string }>;
}

export default async function UsersSettingsPage({
  searchParams,
}: UsersSettingsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const { items, total } = await listManagedUsers({
    organizationId: getEffectiveOrganizationId(user),
    page,
    pageSize: 20,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
            Kullanıcı Yönetimi
          </h1>
          <p className="text-sm text-[var(--text-muted)] sm:text-base">
            Toplam {total} hesap · Operatör ekleyin, rolleri ve erişim
            durumlarını yönetin.
          </p>
        </div>
        <CreateUserDialog />
      </div>

      <UsersManager users={items} currentUserId={user.id} />
    </div>
  );
}
