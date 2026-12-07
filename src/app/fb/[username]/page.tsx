import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("facebook");
}

export function generateMetadata({ params }: PageProps<"/fb/[username]">) {
  return kitMetadata(params, "facebook");
}

export function generateViewport({ params }: PageProps<"/fb/[username]">) {
  return kitViewport(params, "facebook");
}

export default function FacebookKitPage({ params }: PageProps<"/fb/[username]">) {
  return <PublicKit params={params} surface="facebook" />;
}
