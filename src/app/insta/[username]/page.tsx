import { kitMetadata, kitStaticParams, kitViewport, PublicKit } from "@/features/portfolio/public-kit";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return kitStaticParams("instagram");
}

export function generateMetadata({ params }: PageProps<"/insta/[username]">) {
  return kitMetadata(params, "instagram");
}

export function generateViewport({ params }: PageProps<"/insta/[username]">) {
  return kitViewport(params, "instagram");
}

export default function InstagramKitPage({ params }: PageProps<"/insta/[username]">) {
  return <PublicKit params={params} surface="instagram" />;
}
