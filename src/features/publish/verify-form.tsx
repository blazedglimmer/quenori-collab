"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertIcon, ArrowRight } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { confirmEmailLink, type ConfirmLinkState } from "./actions";

/**
 * Email links land on a page with a button instead of acting on GET, so link
 * scanners and previews that open URLs can't use up the token.
 */
export function VerifyForm({ token, next }: { token: string; next: string }) {
  const [state, action, pending] = useActionState<ConfirmLinkState, FormData>(confirmEmailLink, null);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="next" value={next} />
      <div>
        <Button type="submit" variant="signal" size="lg" disabled={pending}>
          {pending ? "Confirming…" : "Confirm and continue"}
          <ArrowRight />
        </Button>
      </div>
      {state?.error ? (
        <div role="alert" className="grid gap-2 border border-bad/60 bg-[#fdecea] p-4 text-sm">
          <p className="flex items-start gap-2 font-medium">
            <AlertIcon className="mt-0.5 size-4 shrink-0 text-bad" />
            {state.error}
          </p>
          <p className="text-ink-soft">
            Publishing? Go back to{" "}
            <Link href="/create/publish" className="font-semibold underline underline-offset-2">
              your draft
            </Link>{" "}
            and send a new email. Signing in?{" "}
            <Link href="/login" className="font-semibold underline underline-offset-2">
              Get a new link
            </Link>
            .
          </p>
        </div>
      ) : null}
    </form>
  );
}
