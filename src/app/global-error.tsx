"use client";

/**
 * Custom global error boundary.
 *
 * Providing this file makes Next use it instead of its auto-generated
 * `/_global-error` page, whose default prerender fails under Next 16 + React 19
 * ("Cannot read properties of null (reading 'useContext')"). This is a plain
 * client component with no context usage, so it prerenders cleanly.
 *
 * global-error replaces the root layout when it renders, so it must supply its
 * own <html> and <body>.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="uz">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <div style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Kutilmagan xatolik yuz berdi</h1>
          <p style={{ fontSize: 14, color: "#475569", marginBottom: 20 }}>
            Iltimos, qayta urinib koʻring. Muammo takrorlansa, administratorga murojaat qiling.
          </p>
          <button
            onClick={() => reset()}
            style={{
              padding: "8px 16px",
              fontSize: 14,
              fontWeight: 500,
              color: "#fff",
              background: "#4f46e5",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            Qayta urinish
          </button>
        </div>
      </body>
    </html>
  );
}
