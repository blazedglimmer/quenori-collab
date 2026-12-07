import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("x");
}

export function generateMetadata({ params }: PageProps<"/x/[username]">) {
  return kitMetadata(params, "x");
}

export function generateViewport({ params }: PageProps<"/x/[username]">) {
  return kitViewport(params, "x");
}

export default function XKitPage({ params }: PageProps<"/x/[username]">) {
  return <PublicKit params={params} surface="x" />;
}
