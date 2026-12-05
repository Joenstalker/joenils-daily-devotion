"use client";

import { useFormStatus } from "react-dom";
import { signInWithGoogle } from "@/app/actions";
import { showInfo } from "@/lib/notifications";

function GoogleSubmitButton() {
  const { pending } = useFormStatus();
  return <button className="button-secondary google-sign-in" type="submit" disabled={pending}>{pending ? "Opening Google…" : "Continue with Google"}</button>;
}

export function GoogleSignInButton() {
  return (
    <form action={signInWithGoogle} onSubmit={() => showInfo("Connecting securely to Google…")}>
      <GoogleSubmitButton />
    </form>
  );
}
