"use server";

import { createAdvice, getPetByPublicId } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { AdviceInput } from "@/lib/advice";

export async function createAdviceAction(
  input: AdviceInput,
  petPublicId?: string,
): Promise<{ id?: string; error?: string }> {
  try {
    const user = await getCurrentUser();
    let petId: number | null = null;
    if (user && petPublicId) {
      const pet = getPetByPublicId(petPublicId);
      if (pet && pet.userId === user.id) petId = pet.id;
    }
    return { id: createAdvice(input, { userId: user?.id ?? null, petId }) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Advies opslaan mislukt.",
    };
  }
}
