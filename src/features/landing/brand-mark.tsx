/**
 * Marca (quadrado azul com 4 pontos) para imagens geradas pelo Next (ícone, OG).
 * Só estilos inline: o gerador de imagens (next/og) não usa Tailwind.
 */
export function BrandMark({ size }: { size: number }) {
  const dot = size * 0.22;
  const gap = size * 0.09;
  const cor = (forte: boolean) => (forte ? "#ffffff" : "rgba(255,255,255,0.6)");
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.22,
        background: "#1366e0",
        display: "flex",
        flexWrap: "wrap",
        alignContent: "center",
        justifyContent: "center",
        gap,
        padding: (size - dot * 2 - gap) / 2,
      }}
    >
      {[true, false, false, true].map((f, i) => (
        <div key={i} style={{ width: dot, height: dot, borderRadius: dot, background: cor(f) }} />
      ))}
    </div>
  );
}
