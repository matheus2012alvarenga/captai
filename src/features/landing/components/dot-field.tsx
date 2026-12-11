"use client";

import { useEffect, useRef } from "react";

/**
 * Campo de pontos em perspectiva, ondulando devagar, com pontos piscando
 * em azul e branco. Canvas 2D puro.
 *
 * Desempenho (Lighthouse no celular):
 *  - desenha um quadro estático na hora e só anima quando a página fica ociosa
 *  - agrupa os pontos por cor/opacidade (≈40 preenchimentos por quadro, em vez de 1 por ponto)
 *  - grade menor no celular, no máximo 30 quadros/s, pausa fora da tela e com a aba escondida
 *  - respeita prefers-reduced-motion (fica só o quadro estático)
 */
const NIVEIS = 20; // níveis de opacidade (agrupamento)

export function DotField({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pequeno = canvas.getBoundingClientRect().width < 640;
    const COLS = pequeno ? 46 : 84;
    const ROWS = pequeno ? 22 : 34;
    const NEAR = 1.2;
    const FAR = 9;
    const CAM_H = 1.15;

    // Fase e "tipo" de cada ponto (alguns piscam em azul, poucos em branco)
    const total = COLS * ROWS;
    const phase = new Float32Array(total);
    const kind = new Uint8Array(total); // 0 normal · 1 azul · 2 branco
    for (let i = 0; i < total; i++) {
      phase[i] = Math.random() * Math.PI * 2;
      const r = Math.random();
      kind[i] = r < 0.045 ? 1 : r < 0.065 ? 2 : 0;
    }
    const estilos = [0, 1].map((cor) =>
      Array.from({ length: NIVEIS + 1 }, (_, n) => `rgba(${cor ? "21,112,239" : "255,255,255"},${(n / NIVEIS).toFixed(2)})`),
    );

    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = true;
    let ultimo = 0;
    let rodando = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      const t = time / 1000;
      ctx.clearRect(0, 0, width, height);
      const fov = height * 0.9;
      const horizon = height * 0.04;
      const cx = width / 2;
      const spread = Math.max(width / fov, 1.6) * 6.5;
      // Um caminho por (cor, nível de opacidade)
      const paths: (Path2D | undefined)[][] = [[], []];

      for (let r = 0; r < ROWS; r++) {
        const z = FAR - (r / (ROWS - 1)) * (FAR - NEAR);
        const depth = 1 - (z - NEAR) / (FAR - NEAR); // 0 longe · 1 perto
        for (let c = 0; c < COLS; c++) {
          const i = r * COLS + c;
          const x = (c / (COLS - 1) - 0.5) * spread;
          const wave =
            Math.sin(x * 0.55 + t * 0.45) * 0.16 + Math.cos(z * 0.7 - t * 0.35) * 0.12 + Math.sin((x + z) * 0.3 + t * 0.2) * 0.08;
          const sx = cx + (x * fov) / z;
          const sy = horizon + ((CAM_H - wave) * fov) / z;
          if (sx < -4 || sx > width + 4 || sy > height + 4) continue;

          let size = Math.max(0.5, (1.5 * fov) / z / 260);
          let alpha = 0.08 + depth * 0.4;
          let cor = 0;
          if (kind[i] !== 0) {
            const blink = (Math.sin(t * 1.3 + phase[i]) + 1) / 2;
            alpha = Math.min(1, alpha + blink * 0.75);
            if (kind[i] === 1) {
              cor = 1;
              size *= 1.25;
            }
          }
          const nivel = Math.round(alpha * NIVEIS);
          const p = (paths[cor][nivel] ??= new Path2D());
          // Ponto pequeno = quadradinho (mais barato e igual a olho nu); maior = círculo
          if (size < 1.2) p.rect(sx - size, sy - size, size * 2, size * 2);
          else {
            p.moveTo(sx + size, sy);
            p.arc(sx, sy, size, 0, Math.PI * 2);
          }
        }
      }
      for (let cor = 0; cor < 2; cor++)
        for (let n = 0; n <= NIVEIS; n++) {
          const p = paths[cor][n];
          if (!p) continue;
          ctx.fillStyle = estilos[cor][n];
          ctx.fill(p);
        }
    };

    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || time - ultimo < 33) return; // ~30 fps
      ultimo = time;
      draw(time);
    };

    resize();
    draw(0);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);

    // Só começa a animar quando o navegador estiver ocioso (não atrasa o carregamento)
    const iniciar = () => {
      if (rodando || reduceMotion) return;
      rodando = true;
      raf = requestAnimationFrame(loop);
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle = 0;
    const timer = window.setTimeout(() => {
      idle = w.requestIdleCallback ? w.requestIdleCallback(iniciar, { timeout: 2000 }) : window.setTimeout(iniciar, 0);
    }, 1500);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (idle && w.cancelIdleCallback) w.cancelIdleCallback(idle);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
