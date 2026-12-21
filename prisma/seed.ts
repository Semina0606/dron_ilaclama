import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { emailSchema, newPasswordSchema } from "../src/lib/validators/auth";
import {
  MESSAGE_TEMPLATE_KEYS,
  MESSAGE_TEMPLATE_META,
} from "../src/lib/notification-templates";

async function upsertCredentialUser(
  prisma: PrismaClient,
  params: {
    email: string;
    password: string;
    name: string;
    role: "ADMIN" | "OPERATOR" | "CUSTOMER";
    mustChangePassword: boolean;
  },
): Promise<{ id: string; created: boolean }> {
  const email = emailSchema.parse(params.email);
  const password = newPasswordSchema.parse(params.password);
  const passwordHash = await hashPassword(password);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    return { id: existing.id, created: false };
  }

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name: params.name,
        emailVerified: true,
        role: params.role,
        isActive: true,
        mustChangePassword: params.mustChangePassword,
        twoFactorEnabled: false,
      },
      select: { id: true },
    });

    await tx.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: passwordHash,
      },
    });

    return user;
  });

  return { id: createdUser.id, created: true };
}

async function main(): Promise<void> {
  const connectionString =
    process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Seed için DATABASE_URL veya DIRECT_URL zorunludur.");
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || "DROTAR Yönetici";

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "SEED_ADMIN_EMAIL ve SEED_ADMIN_PASSWORD ortam değişkenleri zorunludur (şifre koda yazılmaz).",
    );
  }

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const adminResult = await upsertCredentialUser(prisma, {
      email: adminEmail,
      password: adminPassword,
      name: adminName,
      role: "ADMIN",
      mustChangePassword: true,
    });

    console.info(
      adminResult.created
        ? "İlk yönetici hesabı oluşturuldu (mustChangePassword=true)."
        : "Yönetici hesabı zaten mevcut; değişiklik yapılmadı.",
    );

    await prisma.reminderSettings.upsert({
      where: { singletonKey: "default" },
      update: {},
      create: { singletonKey: "default" },
    });

    const channels = ["SMS", "EMAIL", "WHATSAPP_LINK"] as const;
    const defaultTemplates = MESSAGE_TEMPLATE_KEYS.flatMap((key) => {
      const meta = MESSAGE_TEMPLATE_META[key];
      return channels.map((channel) => ({
        key,
        channel,
        subject: channel === "EMAIL" ? meta.defaultSubject : null,
        body:
          channel === "SMS"
            ? meta.defaultSmsBody
            : channel === "EMAIL"
              ? meta.defaultEmailBody
              : meta.defaultWhatsappBody,
        active: true,
      }));
    });
    await prisma.messageTemplate.createMany({
      data: defaultTemplates,
      skipDuplicates: true,
    });

    if (process.env.NODE_ENV === "development") {
      await prisma.businessProfile.upsert({
        where: { singletonKey: "default" },
        update: {},
        create: {
          singletonKey: "default",
          companyName: "DROTAR Demo Tarım",
          dailyCapacity: 2,
          closedDays: [0],
        },
      });

      const demoOperatorEmail = process.env.SEED_DEMO_OPERATOR_EMAIL?.trim();
      const demoOperatorPassword = process.env.SEED_DEMO_OPERATOR_PASSWORD;
      if (demoOperatorEmail && demoOperatorPassword) {
        await upsertCredentialUser(prisma, {
          email: demoOperatorEmail,
          password: demoOperatorPassword,
          name: "Demo Operatör",
          role: "OPERATOR",
          mustChangePassword: true,
        });
      }
      console.info("Geliştirme ortamı demo işletme profili hazırlandı.");
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed hatası:", err instanceof Error ? err.message : err);
  process.exit(1);
});
