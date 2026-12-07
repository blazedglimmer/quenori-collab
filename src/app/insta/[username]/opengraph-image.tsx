import { kitOgImage } from "@/features/portfolio/og-image";

export const alt = "Creator media kit for Instagram on Quenori Collab";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image({ params }: { params: Promise<{ username: string }> }) {
  return kitOgImage(params, "instagram");
}
