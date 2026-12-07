"use client";

import { useEffect } from "react";

// Replaces the root layout when it fails, so it brings its own <html> and styles.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f1ede4", color: "#121212", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "120px 20px", display: "grid", gap: 20 }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontWeight: 400, fontSize: 40, lineHeight: 1.1, margin: 0 }}>
            Quenori Collab didn&apos;t load.
          </h1>
          <p style={{ fontSize: 17, lineHeight: 1.55, margin: 0 }}>
            Something went wrong on our side. If you were building a kit, your draft is saved in this browser. Try again in a
            moment.
          </p>
          <div>
            <button
              type="button"
              onClick={() => retry()}
              style={{ background: "#121212", color: "#f8f6f1", border: 0, padding: "12px 20px", fontSize: 15, fontWeight: 600, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
