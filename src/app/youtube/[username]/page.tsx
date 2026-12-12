import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("youtube");
}

export function generateMetadata({ params }: PageProps<"/youtube/[username]">) {
  return kitMetadata(params, "youtube");
}

export function generateViewport({ params }: PageProps<"/youtube/[username]">) {
  return kitViewport(params, "youtube");
}

export default function YouTubeKitPage({ params }: PageProps<"/youtube/[username]">) {
  return <PublicKit params={params} surface="youtube" />;
}
