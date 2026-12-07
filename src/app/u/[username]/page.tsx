// Served at /@username (see the rewrite in next.config.ts).
import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("index");
}

export function generateMetadata({ params }: PageProps<"/u/[username]">) {
  return kitMetadata(params, "index");
}

export function generateViewport({ params }: PageProps<"/u/[username]">) {
  return kitViewport(params, "index");
}

export default function KitPage({ params }: PageProps<"/u/[username]">) {
  return <PublicKit params={params} surface="index" />;
}
