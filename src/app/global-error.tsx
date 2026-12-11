"use client";

/** Último recurso (erro no layout raiz): HTML mínimo, sem depender do resto do app. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f2f2f2", color: "#0e0f12" }}>
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
          <div role="alert" style={{ maxWidth: 420, background: "#fff", borderRadius: 16, padding: 32, textAlign: "center", border: "1px solid #e8e8ea" }}>
            <h1 style={{ fontSize: 22, margin: 0 }}>Algo deu errado</h1>
            <p style={{ color: "#6b6b72", fontSize: 14 }}>Recarregue a página. Se o problema continuar, tente de novo em alguns minutos.</p>
            <button
              onClick={reset}
              style={{ marginTop: 12, height: 40, padding: "0 16px", border: 0, borderRadius: 8, background: "#1366e0", color: "#fff", fontSize: 14, cursor: "pointer" }}
            >
              Tentar de novo
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
