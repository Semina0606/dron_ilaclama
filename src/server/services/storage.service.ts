import crypto from "node:crypto";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { FileAsset } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseStorageEnv } from "@/lib/env";
import { AppError } from "@/server/action";
import { AuthError, type SessionUser } from "@/server/dal/guards";
import { validateAndSanitizeUpload } from "@/server/services/storage-validation";

const MAX_SIGNED_URL_SECONDS = 300; // 5 dakika
const OWNER_TYPE_RE = /^[a-zA-Z0-9_-]{2,40}$/;

export interface StorageDriver {
  putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<void>;
  getSignedReadUrl(key: string, expiresInSec: number): Promise<string>;
}

let cachedS3Driver: StorageDriver | null = null;

function getDefaultStorageDriver(): StorageDriver {
  if (cachedS3Driver) {
    return cachedS3Driver;
  }

  const env = parseStorageEnv();
  const client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });

  cachedS3Driver = {
    async putObject({ key, body, contentType }) {
      await client.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType,
          ContentDisposition: "inline",
        }),
      );
    },
    async getSignedReadUrl(key, expiresInSec) {
      const command = new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      });
      return getSignedUrl(client, command, { expiresIn: expiresInSec });
    },
  };

  return cachedS3Driver;
}

export function buildRandomStorageKey(
  ownerType: string,
  ext: string,
  now = new Date(),
): string {
  if (!OWNER_TYPE_RE.test(ownerType)) {
    throw new AppError("VALIDATION", "Geçersiz dosya sahiplik türü.");
  }
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${ownerType}/${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;
}

export interface UploadPrivateFileInput {
  buffer: Buffer;
  ownerType: string;
  ownerId: string;
  uploadedById: string;
  tag?: string | null;
  driver?: StorageDriver;
}

export async function uploadPrivateFile(
  input: UploadPrivateFileInput,
): Promise<FileAsset> {
  if (!input.ownerId.trim() || !input.uploadedById.trim()) {
    throw new AppError("VALIDATION", "Dosya sahiplik bilgileri eksik.");
  }

  const sanitized = await validateAndSanitizeUpload(input.buffer);
  const storageKey = buildRandomStorageKey(input.ownerType, sanitized.ext);
  const driver = input.driver ?? getDefaultStorageDriver();

  await driver.putObject({
    key: storageKey,
    body: sanitized.buffer,
    contentType: sanitized.mime,
  });

  return db.fileAsset.create({
    data: {
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      storageKey,
      mime: sanitized.mime,
      size: sanitized.size,
      tag: input.tag ?? null,
      uploadedById: input.uploadedById,
    },
  });
}

export type FileAccessCheck = (
  asset: FileAsset,
  actor: SessionUser,
) => boolean | Promise<boolean>;

function defaultFileAccessCheck(asset: FileAsset, actor: SessionUser): boolean {
  if (actor.role === "ADMIN" || actor.role === "OPERATOR") {
    return true;
  }
  return asset.uploadedById === actor.id;
}

export interface GetSignedFileUrlInput {
  fileId: string;
  actor: SessionUser;
  expiresInSec?: number;
  canAccess?: FileAccessCheck;
  driver?: StorageDriver;
}

export async function getSignedFileUrl(
  input: GetSignedFileUrlInput,
): Promise<{ url: string; expiresInSec: number; mime: string }> {
  const asset = await db.fileAsset.findFirst({
    where: {
      id: input.fileId,
      deletedAt: null,
    },
  });

  if (!asset) {
    throw new AppError("NOT_FOUND", "Dosya bulunamadı.");
  }

  const checker = input.canAccess ?? defaultFileAccessCheck;
  const allowed = await checker(asset, input.actor);
  if (!allowed) {
    throw new AuthError("FORBIDDEN", "Bu dosyaya erişim yetkiniz yok.");
  }

  const requestedTtl = input.expiresInSec ?? MAX_SIGNED_URL_SECONDS;
  const expiresInSec = Math.max(
    30,
    Math.min(MAX_SIGNED_URL_SECONDS, Math.floor(requestedTtl)),
  );
  const driver = input.driver ?? getDefaultStorageDriver();
  const url = await driver.getSignedReadUrl(asset.storageKey, expiresInSec);

  return { url, expiresInSec, mime: asset.mime };
}
