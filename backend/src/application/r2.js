import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Bucket publik (kamera, toko, banner), diakses lewat R2_PUBLIC_URL
export const R2_BUCKET = process.env.R2_BUCKET;
export const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");

// Bucket private (media QC). Jangan dipasangi domain publik: akses hanya
// lewat presigned URL.
export const R2_QC_BUCKET = process.env.R2_QC_BUCKET;

// Bucket private (bukti transfer laporan harian). Sama: tanpa domain publik.
export const R2_DAILY_REPORT_BUCKET = process.env.R2_DAILY_REPORT_BUCKET;

const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
  // SDK v3 versi baru menambah checksum otomatis yang bikin presigned URL
  // ditolak R2. Cloudflare menyarankan dua opsi ini. Versi lama mengabaikannya.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

// Batas S3 DeleteObjects: maksimal 1000 key per request
const DELETE_BATCH_SIZE = 1000;

export const r2PublicUrl = (key) => `${R2_PUBLIC_URL}/${key}`;

export const putObject = (key, body, contentType) =>
  r2.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

// Mengembalikan daftar key yang gagal dihapus (DeleteObjects nggak throw per key)
export const removeObjects = async (keys, bucket = R2_BUCKET) => {
  const failed = [];

  for (let i = 0; i < keys.length; i += DELETE_BATCH_SIZE) {
    const batch = keys.slice(i, i + DELETE_BATCH_SIZE);

    const res = await r2.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );

    failed.push(...(res.Errors ?? []));
  }

  return failed;
};

// Semua key dengan prefix tertentu (otomatis lanjut kalau hasilnya > 1000)
export const listKeys = async (prefix, bucket = R2_BUCKET) => {
  const keys = [];
  let continuationToken;

  do {
    const res = await r2.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );

    for (const object of res.Contents ?? []) {
      keys.push(object.Key);
    }

    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (continuationToken);

  return keys;
};

// URL untuk upload langsung dari browser: PUT ke URL ini dengan header
// Content-Type yang sama persis dengan yang ditandatangani di sini.
export const createUploadUrl = (
  key,
  contentType,
  expiresIn,
  bucket = R2_BUCKET,
) =>
  getSignedUrl(
    r2,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn },
  );

// URL baca sementara untuk file di bucket private
export const createDownloadUrl = (key, expiresIn, bucket = R2_BUCKET) =>
  getSignedUrl(r2, new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn,
  });

// Ukuran dan content type file yang sudah ter-upload, atau null kalau belum ada
export const headObject = async (key, bucket = R2_BUCKET) => {
  try {
    const res = await r2.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );

    return {
      size: res.ContentLength ?? 0,
      contentType: res.ContentType ?? null,
    };
  } catch (error) {
    if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw error;
  }
};
