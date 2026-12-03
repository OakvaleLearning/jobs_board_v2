"use client";

/** Last-resort fallback when the root layout itself fails. Plain HTML: no theme is available here. */
export default function GlobalError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#F2F9D8", color: "#162620" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 8 }}>Something went wrong</h1>
            <p style={{ color: "#6C6C6C", maxWidth: 420 }}>
              Oakvale Jobs couldn&apos;t load. Please try again in a moment.
            </p>
            <button
              onClick={() => unstable_retry()}
              style={{ marginTop: 16, padding: "10px 22px", borderRadius: 999, border: 0, background: "#244034", color: "#fff", fontWeight: 700, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
