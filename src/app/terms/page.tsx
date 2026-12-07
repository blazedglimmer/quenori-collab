import type { Metadata } from "next";
import Link from "next/link";
import { LegalList, LegalPage } from "@/components/site/legal-page";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms",
  description: "The rules for creating, publishing and sharing a media kit on Quenori Collab.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="6 December 2026"
      intro={
        <p>
          These terms cover your use of {SITE.name}, a free {SITE.parentName} tool for building and sharing creator media kits.
          By publishing a kit you agree to them. They&apos;re written to be read; if anything is unclear, ask us.
        </p>
      }
      sections={[
        {
          id: "who",
          title: "Who can publish",
          body: (
            <>
              <p>
                You can publish a kit about yourself, or about a creator you&apos;re authorised to represent, such as a client
                you manage. You confirm this every time you publish. You need an email address you can receive messages at.
              </p>
              <p>
                You&apos;re responsible for what your kit says and for keeping access to your email secure, since that&apos;s
                how you sign in.
              </p>
            </>
          ),
        },
        {
          id: "honest",
          title: "Numbers and screenshots",
          body: (
            <>
              <p>
                The audience figures, demographics and campaign results on your kit must come from your real analytics. Don&apos;t
                invent, inflate or edit them, and don&apos;t attach screenshots that were altered or belong to someone else.
              </p>
              <p>
                {SITE.name} labels where numbers come from (self-reported, or supported by screenshots you attached) but
                doesn&apos;t verify them. Brands should do their own checks before agreeing a deal.
              </p>
            </>
          ),
        },
        {
          id: "brands",
          title: "Brands and collaborations",
          body: (
            <>
              <p>
                Only list collaborations that happened. Brand names and logos belong to their owners. Showing them on your kit
                records that you worked together; it doesn&apos;t mean the brand endorses you or your kit, and your kit says so.
              </p>
              <p>
                Label paid and gifted work honestly, as the advertising disclosure rules where you and your audience live
                require.
              </p>
            </>
          ),
        },
        {
          id: "content",
          title: "Your content",
          body: (
            <>
              <p>
                You keep ownership of everything you add. You give {SITE.parentName} permission to store, display and format it
                as needed to run the service: to show your kit at its link, create its preview images and, if you opt in, list
                it in Explore.
              </p>
              <p>
                Only upload images you have the right to use. Remove anything you no longer want shown; it disappears from
                your public kit as soon as you save.
              </p>
            </>
          ),
        },
        {
          id: "rules",
          title: "What's not allowed",
          body: (
            <LegalList
              items={[
                <>impersonating someone, or using accounts that aren&apos;t yours or your client&apos;s;</>,
                <>misleading numbers, fake collaborations or implied endorsements;</>,
                <>spam, scams, phishing or anything that collects other people&apos;s details under false pretences;</>,
                <>hateful, sexual, violent or otherwise harmful content, or content that infringes someone&apos;s rights;</>,
                <>usernames chosen to look official or to pass as another person or brand;</>,
                <>scraping, overloading or trying to get around the service&apos;s limits or security.</>,
              ]}
            />
          ),
        },
        {
          id: "moderation",
          title: "Reports and moderation",
          body: (
            <>
              <p>
                Anyone can report a kit using the link at the bottom of it. Moderators can take a kit offline if it breaks
                these terms. A suspended kit can&apos;t be republished; contact us if you think we got it wrong.
              </p>
            </>
          ),
        },
        {
          id: "deals",
          title: "Rates and deals",
          body: (
            <p>
              Rates on a kit are set by the creator and are a starting point, not an offer. {SITE.name} isn&apos;t part of any
              deal between creators and brands and doesn&apos;t handle payments.
            </p>
          ),
        },
        {
          id: "service",
          title: "The service",
          body: (
            <>
              <p>
                {SITE.name} is free. We work to keep it available and your data safe, but we provide it as it is, without
                guarantees that it will always be available or error-free. Features may change.
              </p>
              <p>
                You can delete your account at any time from your{" "}
                <Link href="/studio" className="font-semibold text-ink underline underline-offset-2">
                  studio
                </Link>
                . Our{" "}
                <Link href="/privacy" className="font-semibold text-ink underline underline-offset-2">
                  privacy notice
                </Link>{" "}
                explains what happens to your data.
              </p>
            </>
          ),
        },
        {
          id: "changes",
          title: "Changes and contact",
          body: (
            <p>
              When these terms change, the date at the top changes with them, and continuing to publish means you accept the
              new version. Questions go to the {SITE.parentName} team through{" "}
              <a href={SITE.parentUrl} className="font-semibold text-ink underline underline-offset-2">
                {SITE.parentUrl.replace(/^https?:\/\//, "")}
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
