"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "../actions";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
      <path fill="#4285F4" d="M21.3 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1 2.3-2.1 3l3.3 2.5c1.9-1.8 2.6-4.5 2.6-7.8z" />
      <path fill="#FBBC05" d="M6.3 14.3a6 6 0 0 1 0-4.6L3 7.2a9.7 9.7 0 0 0 0 9.6l3.3-2.5z" />
      <path fill="#34A853" d="M12 21.7c2.6 0 4.8-.9 6.4-2.4l-3.3-2.5c-.9.6-2 1-3.1 1-2.4 0-4.5-1.6-5.2-3.9L3.6 16.4c1.6 3.1 4.8 5.3 8.4 5.3z" />
    </svg>
  );
}

function Inner({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="h-10 w-full bg-white">
      {pending ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
      {label}
    </Button>
  );
}

export function GoogleButton({ next, label = "Continuar com Google" }: { next: string; label?: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <Inner label={label} />
    </form>
  );
}
