/**
 * Geometria simplificada do Brasil para o mapa em pontos.
 * Contorno aproximado em [longitude, latitude] — suficiente para ilustração.
 * Tudo é determinístico (sem Math.random) para não quebrar a hidratação SSR.
 */

const BRAZIL_OUTLINE: [number, number][] = [
  [-73.9, -7.3], [-72.9, -5.2], [-70.0, -4.2], [-69.4, -1.1], [-69.8, 1.7],
  [-66.9, 1.2], [-64.8, 4.1], [-63.4, 3.9], [-60.7, 5.2], [-59.6, 1.7],
  [-56.5, 1.9], [-54.0, 2.2], [-51.6, 4.2], [-50.0, 1.0], [-48.5, -0.7],
  [-44.5, -2.4], [-41.0, -2.9], [-38.5, -3.7], [-35.2, -5.4], [-34.8, -7.1],
  [-35.3, -9.0], [-37.0, -11.0], [-38.5, -13.0], [-39.0, -15.0], [-39.2, -17.7],
  [-40.3, -20.3], [-41.0, -22.0], [-43.2, -23.0], [-46.3, -24.0], [-48.5, -26.0],
  [-48.6, -28.5], [-50.3, -31.0], [-52.1, -32.2], [-53.4, -33.7], [-53.2, -32.6],
  [-55.6, -30.9], [-57.6, -30.2], [-55.8, -28.0], [-53.8, -27.1], [-54.6, -25.6],
  [-54.3, -24.0], [-55.6, -22.6], [-57.9, -22.1], [-57.8, -19.0], [-58.2, -16.3],
  [-60.2, -16.2], [-60.3, -13.7], [-62.8, -13.0], [-65.3, -10.8], [-66.5, -9.8],
  [-68.6, -11.1], [-70.6, -11.0], [-70.6, -9.5], [-72.4, -10.0], [-73.4, -9.4],
];

const LON_MIN = -74.5;
const LON_MAX = -34.2;
const LAT_MAX = 5.8;
const LAT_MIN = -34.2;

export const MAP_WIDTH = 600;
export const MAP_HEIGHT = Math.round((MAP_WIDTH * (LAT_MAX - LAT_MIN)) / (LON_MAX - LON_MIN));

/** Projeção equiretangular simples → coordenadas do SVG */
export function project(lon: number, lat: number): { x: number; y: number } {
  return {
    x: ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * MAP_WIDTH,
    y: ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * MAP_HEIGHT,
  };
}

function insidePolygon(lon: number, lat: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** PRNG determinístico (mulberry32) */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MapDot {
  x: number;
  y: number;
  /** 0–1: intensidade (mais forte no litoral/sudeste, onde há mais empresas) */
  weight: number;
  accent: boolean;
}

export function buildBrazilDots(step = 0.78): MapDot[] {
  const rand = seeded(42);
  const dots: MapDot[] = [];
  for (let lat = LAT_MAX; lat >= LAT_MIN; lat -= step) {
    for (let lon = LON_MIN; lon <= LON_MAX; lon += step) {
      if (!insidePolygon(lon, lat, BRAZIL_OUTLINE)) continue;
      const { x, y } = project(lon, lat);
      // Densidade ilustrativa: mais "empresas" perto do litoral leste e do Sudeste/Sul
      const coast = Math.max(0, 1 - (lon + 34.5) / -18);
      const south = Math.max(0, 1 - Math.abs(lat + 22) / 14);
      const weight = Math.min(1, 0.25 + coast * 0.45 + south * 0.35 + rand() * 0.15);
      dots.push({ x, y, weight, accent: rand() < 0.06 + weight * 0.08 });
    }
  }
  return dots;
}

export interface MapCity {
  label: string;
  x: number;
  y: number;
}

const CITY_LIST: { label: string; lon: number; lat: number }[] = [
  { label: "Energia solar · Fortaleza, CE", lon: -38.6, lat: -3.9 },
  { label: "Clínicas · Belo Horizonte, MG", lon: -43.9, lat: -19.9 },
  { label: "Academias · Curitiba, PR", lon: -49.3, lat: -25.4 },
  { label: "Imobiliárias · Goiânia, GO", lon: -49.25, lat: -16.7 },
  { label: "Restaurantes · Salvador, BA", lon: -38.7, lat: -12.97 },
  { label: "Pet shops · Porto Alegre, RS", lon: -51.2, lat: -30.0 },
  { label: "Oficinas · Manaus, AM", lon: -60.0, lat: -3.1 },
  { label: "Advocacia · São Paulo, SP", lon: -46.6, lat: -23.4 },
  { label: "Salões de beleza · Recife, PE", lon: -35.1, lat: -8.05 },
];

export const MAP_CITIES: MapCity[] = CITY_LIST.map((c) => ({ label: c.label, ...project(c.lon, c.lat) }));
