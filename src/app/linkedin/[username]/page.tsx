import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("linkedin");
}

export function generateMetadata({ params }: PageProps<"/linkedin/[username]">) {
  return kitMetadata(params, "linkedin");
}

export function generateViewport({ params }: PageProps<"/linkedin/[username]">) {
  return kitViewport(params, "linkedin");
}

export default function LinkedInKitPage({ params }: PageProps<"/linkedin/[username]">) {
  return <PublicKit params={params} surface="linkedin" />;
}
