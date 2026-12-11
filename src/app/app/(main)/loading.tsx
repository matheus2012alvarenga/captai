/** Enquanto a próxima tela do app carrega: esqueleto leve (sem pular o layout). */
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8" role="status" aria-label="Carregando">
      <div className="h-7 w-48 animate-pulse rounded-lg bg-line" />
      <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-line/70" />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
      <div className="mt-3 h-64 animate-pulse rounded-2xl bg-white" />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
