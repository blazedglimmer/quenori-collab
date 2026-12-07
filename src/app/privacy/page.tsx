import type { Metadata } from "next";
import Link from "next/link";
import { LegalList, LegalPage } from "@/components/site/legal-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Quenori Collab collects, why, who processes it and how long it's kept.",
  alternates: { canonical: "/privacy" },
};

const strong = (text: string) => <strong className="font-semibold text-ink">{text}</strong>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="6 December 2026"
      intro={
        <>
          <p>
            {SITE.name} is a {SITE.parentName} product for building and sharing creator media kits. This page explains what we
            collect, why, and what you control. The short version: you can build a kit without an account, your sign-in email
            is never shown, screenshots stay private unless you choose to show them, and we don&apos;t use advertising or
            third-party tracking.
          </p>
        </>
      }
      sections={[
        {
          id: "building",
          title: "While you build a kit",
          body: (
            <>
              <p>
                Your draft is saved in your browser&apos;s local storage. We also keep a private copy on our servers, linked to
                a random cookie in your browser, so you can recover it if local storage is cleared. Nobody else can open it.
                The server copy and any images you uploaded are deleted 7 days after your last change if you don&apos;t
                publish.
              </p>
            </>
          ),
        },
        {
          id: "screenshots",
          title: "Analytics screenshots",
          body: (
            <>
              <p>
                When you add an analytics screenshot, the text is read {strong("in your browser")}; the image isn&apos;t sent
                anywhere to do that. If you keep the screenshot as supporting evidence, it&apos;s uploaded to private storage.
                Uploads are re-encoded, which removes hidden metadata such as location and camera details.
              </p>
              <p>
                A screenshot only appears on your public kit if you switch on &ldquo;Show on my kit&rdquo; for it. You can
                switch it off or remove it at any time.
              </p>
              <p>
                If AI reading is available and you choose {strong("Read with AI")} for a screenshot, that one image is sent to
                Anthropic to transcribe the numbers. Nothing else from your draft is sent. Anthropic processes it as our
                service provider, under its commercial terms.
              </p>
            </>
          ),
        },
        {
          id: "account",
          title: "Publishing and your account",
          body: (
            <>
              <p>
                To publish, you confirm an email address with a link or a 6-digit code. That address is your account: we use
                it to sign you in and to send messages about your kit. It&apos;s {strong("never shown on your kit")}. The
                business email you choose to display is a separate field you control.
              </p>
              <p>
                Everything you put on your published kit is public at its link: your profile, the numbers you confirmed, your
                collaborations and any rates you choose to show. Your kit appears in Explore, our creator directory, and in
                search engines only if you turn that on in your studio.
              </p>
            </>
          ),
        },
        {
          id: "views",
          title: "Kit views",
          body: (
            <>
              <p>
                To show you how often your kit is viewed, we count one view per visitor, page and day. Each view is stored
                with a one-way hash of the visitor&apos;s IP address and browser that changes every day, the website they came
                from (domain only) and their country as reported by our hosting provider. We never store the IP address
                itself, and your own visits aren&apos;t counted. View records are deleted after 13 months.
              </p>
            </>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: (
            <>
              <p>We only use cookies that the service needs to work:</p>
              <LegalList
                items={[
                  <>a sign-in cookie that keeps you signed in for up to 30 days;</>,
                  <>a draft cookie that links your browser to your private draft copy;</>,
                  <>a short-lived cookie that ties a sign-in or publishing code to your browser.</>,
                ]}
              />
              <p>There are no advertising, analytics or third-party tracking cookies.</p>
            </>
          ),
        },
        {
          id: "safety",
          title: "Abuse prevention and reports",
          body: (
            <>
              <p>
                To limit abuse, we count requests per IP address and per email for short periods. These counters are stored
                as keyed hashes, not raw addresses, and expire within a day.
              </p>
              <p>
                If you report a kit, we store your report, a keyed hash of your IP address and, only if you give it, your
                email address so a moderator can follow up. The creator isn&apos;t told who reported them.
              </p>
              <p>
                We keep an internal log of sensitive account changes, such as publishing, username changes and deletion,
                to investigate misuse.
              </p>
            </>
          ),
        },
        {
          id: "processors",
          title: "Who processes your data",
          body: (
            <>
              <p>We use these providers to run the service:</p>
              <LegalList
                items={[
                  <>{strong("Vercel")} hosts the website;</>,
                  <>{strong("Neon")} hosts the database;</>,
                  <>{strong("Cloudflare R2")} stores uploaded images;</>,
                  <>{strong("Resend")} sends sign-in and publishing emails;</>,
                  <>{strong("Anthropic")} reads a screenshot only when you ask for AI reading.</>,
                ]}
              />
              <p>We don&apos;t sell personal data or share it with advertisers.</p>
            </>
          ),
        },
        {
          id: "retention",
          title: "Deleting your data",
          body: (
            <>
              <p>
                You can edit your kit, take it offline or delete your account from your{" "}
                <Link href="/studio" className="font-semibold text-ink underline underline-offset-2">
                  studio
                </Link>
                . Deleting takes your kit offline immediately. After 30 days, your account, kit and uploaded images are
                permanently deleted; signing in before then lets you restore everything.
              </p>
              <p>
                After a username stops being used, we keep it reserved for 90 days so nobody can take over links you shared.
              </p>
            </>
          ),
        },
        {
          id: "contact",
          title: "Questions",
          body: (
            <p>
              For privacy questions or requests, contact the {SITE.parentName} team through{" "}
              <a href={SITE.parentUrl} className="font-semibold text-ink underline underline-offset-2">
                {SITE.parentUrl.replace(/^https?:\/\//, "")}
              </a>
              . When this notice changes, the date at the top changes with it.
            </p>
          ),
        },
      ]}
    />
  );
}
