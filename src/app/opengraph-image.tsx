import { siteOgImage } from "@/features/portfolio/og-image";

export const alt = "Quenori Collab: your audience is your portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return siteOgImage();
}
