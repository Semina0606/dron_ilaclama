import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FileAsset } from "@/generated/prisma/client";
import { AppError } from "@/server/action";
import { AuthError } from "@/server/dal/guards";
import {
  getSignedFileUrl,
  uploadPrivateFile,
  type StorageDriver,
} from "@/server/services/storage.service";
import {
  MAX_UPLOAD_BYTES,
  validateAndSanitizeUpload,
} from "@/server/services/storage-validation";

const mockCreateAsset = vi.fn();
const mockFindFirstAsset = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    fileAsset: {
      create: (...args: unknown[]) => mockCreateAsset(...args),
      findFirst: (...args: unknown[]) => mockFindFirstAsset(...args),
    },
  },
}));

describe("storage.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it(".exe (MZ) başlığına sahip sahte jpeg dosyasını reddeder", async () => {
    // Windows PE executable header ("MZ...") masquerading as image.jpg
    const fakeJpegExe = Buffer.from([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00,
      0xff, 0xff, 0x00, 0x00,
    ]);

    await expect(validateAndSanitizeUpload(fakeJpegExe)).rejects.toThrow(
      AppError,
    );
  });

  it("5 MB üzerindeki dosyayı reddeder", async () => {
    const oversized = Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;

    await expect(validateAndSanitizeUpload(oversized)).rejects.toThrow(
      /5 MB/,
    );
  });

  it("GPS/EXIF verisi içeren JPEG fotoğraftan EXIF/GPS bilgisini temizler", async () => {
    const jpegWithGps = await sharp({
      create: {
        width: 32,
        height: 32,
        channels: 3,
        background: { r: 21, g: 128, b: 61 },
      },
    })
      .jpeg()
      .withExif({
        IFD0: {
          Make: "DROTAR-Drone",
          Model: "Agric-X1",
        },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLatitude: "39/1 55/1 30/1",
          GPSLongitudeRef: "E",
          GPSLongitude: "32/1 51/1 15/1",
        },
      })
      .toBuffer();

    const beforeMeta = await sharp(jpegWithGps).metadata();
    expect(beforeMeta.exif).toBeDefined();
    expect(beforeMeta.exif?.toString("latin1")).toContain("DROTAR-Drone");

    const sanitized = await validateAndSanitizeUpload(jpegWithGps);
    expect(sanitized.mime).toBe("image/jpeg");
    expect(sanitized.ext).toBe("jpg");

    const afterMeta = await sharp(sanitized.buffer).metadata();
    expect(afterMeta.exif).toBeUndefined();
    expect(afterMeta.width).toBe(32);
    expect(afterMeta.height).toBe(32);
  });

  it("yüklemede rastgele anahtar üretir ve FileAsset kaydeder", async () => {
    const pdfBuffer = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF");
    const putObject = vi.fn().mockResolvedValue(undefined);
    const getSignedReadUrl = vi.fn();
    const driver: StorageDriver = { putObject, getSignedReadUrl };

    const createdAsset: FileAsset = {
      id: "fa_1",
      organizationId: "org_default_drotar",
      ownerType: "receipt",
      ownerId: "tx_1",
      storageKey: "receipt/2026/12/mock.pdf",
      mime: "application/pdf",
      size: pdfBuffer.length,
      tag: null,
      uploadedById: "usr_1",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };
    mockCreateAsset.mockResolvedValue(createdAsset);

    const asset = await uploadPrivateFile({
      buffer: pdfBuffer,
      ownerType: "receipt",
      ownerId: "tx_1",
      uploadedById: "usr_1",
      driver,
    });

    expect(putObject).toHaveBeenCalledTimes(1);
    const putArgs = putObject.mock.calls[0]?.[0] as {
      key: string;
      contentType: string;
    };
    expect(putArgs.key).toMatch(/^receipt\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
    expect(putArgs.contentType).toBe("application/pdf");
    expect(asset.id).toBe("fa_1");
  });

  it("imzalı URL üretiminde sahiplik kontrolü yapar ve süreyi 5 dk ile sınırlar", async () => {
    const asset: FileAsset = {
      id: "fa_2",
      organizationId: "org_default_drotar",
      ownerType: "operation",
      ownerId: "op_1",
      storageKey: "operation/2026/12/test.jpg",
      mime: "image/jpeg",
      size: 1234,
      tag: null,
      uploadedById: "usr_owner",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    };
    mockFindFirstAsset.mockResolvedValue(asset);

    const driver: StorageDriver = {
      putObject: vi.fn(),
      getSignedReadUrl: vi
        .fn()
        .mockResolvedValue("https://r2.example.test/signed"),
    };

    // Başka müşteri erişemez
    await expect(
      getSignedFileUrl({
        fileId: "fa_2",
        actor: {
          id: "usr_other",
          email: "other@test.com",
          role: "CUSTOMER",
        },
        driver,
      }),
    ).rejects.toThrow(AuthError);

    // Sahibi erişebilir ve 3600 sn istese bile 300 sn ile sınırlanır
    const signed = await getSignedFileUrl({
      fileId: "fa_2",
      actor: {
        id: "usr_owner",
        email: "owner@test.com",
        role: "CUSTOMER",
      },
      expiresInSec: 3600,
      driver,
    });

    expect(signed.expiresInSec).toBe(300);
    expect(signed.url).toBe("https://r2.example.test/signed");
  });
});
