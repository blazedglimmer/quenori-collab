import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge the custom type scale so `text-display` isn't mistaken
// for a colour and dropped when combined with `text-ink`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["mega", "display", "headline", "title", "micro"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
