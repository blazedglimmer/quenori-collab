"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { AlertIcon, Check, CopyIcon, ShareIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { AffixInput, Input } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { CREATE_STORAGE_KEY } from "@/features/builder/store";
import { signOut } from "@/features/publish/actions";
import { validateUsername } from "@/lib/usernames";
import { changeUsername, deleteAccount, restoreAccount, setDiscoverable, setPublished } from "./actions";

function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-[0.8125rem] font-medium text-bad">
      <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
      {children}
    </p>
  );
}

export function CopyLinkButton({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy your link", url);
        }
      }}
    >
      {copied ? <Check /> : <CopyIcon />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}

/** Shown once after publishing; also clears the finished guest draft from this browser. */
export function PublishedBanner({ url, display }: { url: string; display: string }) {
  useEffect(() => {
    try {
      localStorage.removeItem(CREATE_STORAGE_KEY);
    } catch {
      // Storage unavailable: nothing to clear.
    }
    window.history.replaceState(null, "", "/studio");
  }, []);
  const share = `https://x.com/intent/post?text=${encodeURIComponent("My media kit is live:")}&url=${encodeURIComponent(url)}`;
  return (
    <section aria-live="polite" className="grid gap-4 border border-ink bg-signal p-5 text-ink sm:p-6">
      <p className="eyebrow">Published</p>
      <h2 className="display-serif text-title">Your kit is live.</h2>
      <p className="max-w-prose text-[0.9375rem] leading-relaxed">
        Put <strong className="font-semibold">{display}</strong> in your bio and send it to brands. Every platform also has its own
        page.
      </p>
      <div className="flex flex-wrap gap-2">
        <CopyLinkButton url={url} />
        <Button asChild variant="primary" size="sm">
          <a href={share} target="_blank" rel="noopener noreferrer">
            <ShareIcon />
            Share on X
          </a>
        </Button>
      </div>
    </section>
  );
}

export function DiscoverableToggle({ initial }: { initial: boolean }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-2">
      <div className="flex items-start justify-between gap-6">
        <label htmlFor={id} className="grid cursor-pointer gap-0.5">
          <span className="text-sm font-semibold">Let brands discover my kit</span>
          <span className="text-[0.8125rem] leading-snug text-muted">
            Lists your kit in Explore, the public creator directory, and lets search engines index it. Off by default; your
            link works either way.
          </span>
        </label>
        <Switch
          id={id}
          checked={value}
          disabled={pending}
          onCheckedChange={(next) => {
            setError(null);
            setValue(next);
            startTransition(async () => {
              const res = await setDiscoverable(next);
              if (!res.ok) {
                setValue(!next);
                setError(res.error);
              } else router.refresh();
            });
          }}
        />
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function PublishToggle({ published }: { published: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (next: boolean) =>
    startTransition(async () => {
      setError(null);
      const res = await setPublished(next);
      if (!res.ok) setError(res.error);
      else router.refresh();
    });

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-0.5">
          <p className="text-sm font-semibold">{published ? "Your kit is public" : "Your kit is offline"}</p>
          <p className="text-[0.8125rem] leading-snug text-muted">
            {published
              ? "Take it offline any time. Your link shows a “not available” page until you republish."
              : "Only you can see it. Republish to bring your link back."}
          </p>
        </div>
        {published ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={pending}>
                Unpublish
              </Button>
            </DialogTrigger>
            <DialogContent title="Take your kit offline?" description="Your link stops working until you republish. Nothing is deleted.">
              <div className="flex justify-end gap-2">
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="primary" onClick={() => run(false)}>
                    Unpublish
                  </Button>
                </DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        ) : (
          <Button variant="signal" size="sm" disabled={pending} onClick={() => run(true)}>
            {pending ? "Publishing…" : "Republish"}
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function UsernameForm({ current, host }: { current: string; host: string }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const local = value.trim() && value.trim().toLowerCase() !== current ? validateUsername(value) : null;

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setSaved(false);
        if (local && !local.ok) {
          setError(local.error);
          return;
        }
        startTransition(async () => {
          const res = await changeUsername(value);
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setSaved(true);
          if (res.username) setValue(res.username);
          router.refresh();
        });
      }}
    >
      <Field
        label="Username"
        hint="Changing it moves your kit to a new link. The old link redirects for 90 days and nobody else can take it meanwhile."
      >
        <AffixInput
          id={id}
          prefix={`${host}/@`}
          value={value}
          onChange={(e) => {
            setSaved(false);
            setValue(e.target.value);
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={30}
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      {saved ? (
        <p role="status" className="flex items-center gap-2 text-[0.8125rem] font-medium text-good">
          <Check className="size-3.5" />
          Username updated.
        </p>
      ) : null}
      <div>
        <Button type="submit" variant="outline" size="sm" disabled={pending || !value.trim() || value.trim().toLowerCase() === current}>
          {pending ? "Saving…" : "Change username"}
        </Button>
      </div>
    </form>
  );
}

export function SignOutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}

export function DeleteAccount({ username }: { username: string }) {
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="danger" size="sm">
          <TrashIcon />
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Delete your account?"
        description="Your kit goes offline now. Everything is permanently deleted after 30 days unless you sign in and restore it."
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            startTransition(async () => {
              const res = await deleteAccount(confirmation);
              if (res && !res.ok) setError(res.error);
            });
          }}
        >
          <Field label={`Type ${username} to confirm`}>
            <Input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button type="submit" variant="danger" disabled={pending || confirmation.trim().toLowerCase() !== username}>
              {pending ? "Deleting…" : "Delete account"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreAccount() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-2">
      <div>
        <Button
          variant="signal"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const res = await restoreAccount();
              if (!res.ok) setError(res.error);
              else router.refresh();
            })
          }
        >
          {pending ? "Restoring…" : "Restore my account"}
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
