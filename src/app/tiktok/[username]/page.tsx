import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("tiktok");
}

export function generateMetadata({ params }: PageProps<"/tiktok/[username]">) {
  return kitMetadata(params, "tiktok");
}

export function generateViewport({ params }: PageProps<"/tiktok/[username]">) {
  return kitViewport(params, "tiktok");
}

export default function TikTokKitPage({ params }: PageProps<"/tiktok/[username]">) {
  return <PublicKit params={params} surface="tiktok" />;
}
