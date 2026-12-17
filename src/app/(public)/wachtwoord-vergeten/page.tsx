import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Wachtwoord vergeten" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-center">
      <div>
        <p className="eyebrow mb-2">Mijn OerVoer</p>
        <h1 className="text-4xl leading-tight">Wachtwoord vergeten?</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
          Vul het e-mailadres van je account in. De beheerder ziet je aanvraag en helpt je om
          weer toegang te krijgen tot je dieren en adviezen.
        </p>
        <p className="mt-6 rounded-2xl bg-bone/70 p-4 text-xs leading-relaxed text-muted">
          Om je account veilig te houden, sturen we geen wachtwoord per e-mail. De beheerder
          stelt na je aanvraag een nieuw wachtwoord voor je in en laat weten hoe je kunt inloggen.
        </p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
