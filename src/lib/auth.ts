import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserBySessionHash } from "./db";
import type { UserRecord } from "./types";

export const SESSION_COOKIE = "oervoer_sessie";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(): string {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<UserRecord | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getUserBySessionHash(hashToken(token));
}

export async function requireUser(nextPath = "/account"): Promise<UserRecord> {
  const user = await getCurrentUser();
  if (!user) redirect(`/inloggen?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Alleen dit account krijgt toegang tot /beheer, ook als een ander account admin is. */
export const BEHEER_EMAIL = "bojan@studiovanderheide.nl";

export function isAdminAccount(
  user: Pick<UserRecord, "email" | "role"> | null | undefined,
): boolean {
  return Boolean(
    user &&
      user.role === "admin" &&
      normalizeEmail(user.email) === BEHEER_EMAIL,
  );
}

export async function requireAdmin(nextPath = "/beheer"): Promise<UserRecord> {
  const user = await getCurrentUser();
  if (!user) redirect(`/inloggen?next=${encodeURIComponent(nextPath)}`);
  if (!isAdminAccount(user)) redirect("/account?fout=geen-toegang");
  return user;
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function safeNext(value: unknown): string {
  const next = String(value ?? "");
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  return "/account";
}
