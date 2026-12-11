"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MAP_CITIES, MAP_HEIGHT, MAP_WIDTH, buildBrazilDots } from "../lib/brazil-geo";

/** Círculo como subcaminho SVG (vários pontos num único <path>) */
const circ = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/**
 * Mapa do Brasil em pontos, com glow azul e tooltips aparecendo em sequência.
 * Desempenho: os ~1.500 pontos fixos viram poucos <path> (um por opacidade); só os pontos
 * perto da cidade ativa são desenhados à parte. A troca de cidade só roda com o mapa visível.
 */
export function BrazilMap() {
  const dots = useMemo(() => buildBrazilDots(), []);
  const base = useMemo(() => {
    const grupos = new Map<string, string[]>();
    for (const d of dots) {
      const key = d.accent ? "a" : (0.28 + d.weight * 0.5).toFixed(1);
      (grupos.get(key) ?? grupos.set(key, []).get(key)!).push(circ(d.x, d.y, 2));
    }
    return [...grupos].map(([k, parts]) => ({ k, d: parts.join("") }));
  }, [dots]);
  const [active, setActive] = useState(0);
  const [visivel, setVisivel] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Com "reduzir movimento" ligado, o mapa fica parado (sem troca de cidade nem pulso)
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visivel) return;
    const id = setInterval(() => setActive((a) => (a + 1) % MAP_CITIES.length), 2400);
    return () => clearInterval(id);
  }, [visivel]);

  const city = MAP_CITIES[active];
  const leftPct = (city.x / MAP_WIDTH) * 100;
  // Alinha o tooltip para dentro perto das bordas (evita corte no mobile)
  const shiftX = leftPct > 70 ? "-88%" : leftPct < 30 ? "-12%" : "-50%";

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-[560px]">
      <div aria-hidden className="absolute inset-[18%] rounded-full bg-brand/30 blur-[100px]" />
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        className="relative h-auto w-full"
        role="img"
        aria-label="Mapa do Brasil formado por pontos, representando empresas em todos os estados"
      >

        {base.map((g) => (
          <path key={g.k} d={g.d} fill={g.k === "a" ? "#1570EF" : "#FFFFFF"} fillOpacity={g.k === "a" ? 0.9 : Number(g.k)} />
        ))}
        {/* Pontos acesos perto da cidade ativa */}
        <path
          d={dots
            .filter((d) => Math.hypot(d.x - city.x, d.y - city.y) < 34)
            .map((d) => circ(d.x, d.y, 2.6))
            .join("")}
          fill="#1570EF"
        />

        {/* Pulso na cidade ativa */}
        <circle cx={city.x} cy={city.y} r="5" fill="#1570EF" />
        {visivel && (
          <circle key={active} cx={city.x} cy={city.y} r="5" fill="none" stroke="#1570EF" strokeWidth="2">
            <animate attributeName="r" from="5" to="26" dur="1.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" from="0.9" to="0" dur="1.6s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>

      {/* Tooltip HTML posicionado em % sobre o SVG */}
      <div
          key={active}
          className="pointer-events-none absolute z-10 animate-pop motion-reduce:animate-none rounded-lg border border-white/10 bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-ink shadow-float"
          style={{
            left: `${leftPct}%`,
            top: `${(city.y / MAP_HEIGHT) * 100}%`,
            translate: `${shiftX} calc(-100% - 14px)`,
          }}
          aria-live="polite"
        >
          {city.label}
      </div>
    </div>
  );
}
