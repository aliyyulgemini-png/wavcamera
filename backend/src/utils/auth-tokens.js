import jwt from "jsonwebtoken";

const SECRET = process.env.AUTH_JWT_SECRET;
if (!SECRET) throw new Error("AUTH_JWT_SECRET belum diset");

const ACCESS_TTL = 60 * 60; // 1 jam
const REFRESH_TTL = 60 * 60 * 24 * 30; // 30 hari

export function issueSession(userId) {
  const sign = (typ, ttl) =>
    jwt.sign({ sub: userId, typ }, SECRET, {
      algorithm: "HS256",
      expiresIn: ttl,
    });

  return {
    access_token: sign("access", ACCESS_TTL),
    refresh_token: sign("refresh", REFRESH_TTL),
    expires_in: ACCESS_TTL,
    expires_at: Math.floor(Date.now() / 1000) + ACCESS_TTL,
  };
}

// Mengembalikan payload kalau valid dan tipenya cocok, selain itu null
export function verifyToken(token, typ) {
  try {
    const payload = jwt.verify(token, SECRET, { algorithms: ["HS256"] });
    return payload.typ === typ ? payload : null;
  } catch {
    return null;
  }
}
