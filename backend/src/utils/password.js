import bcrypt from "bcryptjs";
import { prisma } from "../lib/database.js";

const DUMMY_HASH = bcrypt.hashSync("dummy-password", 10);

// status: "ok" | "invalid" | "unconfirmed" | "banned"
export async function checkPassword(supabaseId, password) {
  const rows = supabaseId
    ? await prisma.$queryRaw`
        SELECT encrypted_password, email_confirmed_at, banned_until
        FROM auth.users
        WHERE id = ${supabaseId}::uuid AND deleted_at IS NULL`
    : [];
  const row = rows[0];

  // Selalu jalankan compare, supaya waktu respons sama walau user tidak ada
  const match = await bcrypt.compare(
    password,
    row?.encrypted_password || DUMMY_HASH,
  );

  if (!row || !match) return { status: "invalid" };
  if (!row.email_confirmed_at) return { status: "unconfirmed" };
  if (row.banned_until && new Date(row.banned_until) > new Date()) {
    return { status: "banned" };
  }
  return { status: "ok" };
}

export async function setPassword(supabaseId, newPassword) {
  const hash = await bcrypt.hash(newPassword, 10);
  await prisma.$executeRaw`
    UPDATE auth.users
    SET encrypted_password = ${hash}, updated_at = now()
    WHERE id = ${supabaseId}::uuid`;
}
