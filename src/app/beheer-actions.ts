"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { resolvePasswordReset } from "@/lib/db";

/** Beheerder handelt een wachtwoordaanvraag af met een nieuw (tijdelijk) wachtwoord. */
export async function handlePasswordResetAction(formData: FormData): Promise<void> {
  await requireAdmin("/beheer/gebruikers");
  const requestId = Number(formData.get("requestId"));
  const userId = Number(formData.get("userId"));
  const password = String(formData.get("password") ?? "");
  if (
    !Number.isFinite(requestId) ||
    !Number.isFinite(userId) ||
    password.length < 8
  ) {
    redirect("/beheer/gebruikers?reset=fout");
  }
  const ok = resolvePasswordReset(requestId, userId, hashPassword(password));
  if (!ok) redirect("/beheer/gebruikers?reset=fout");
  revalidatePath("/beheer/gebruikers");
  redirect("/beheer/gebruikers?reset=1");
}
