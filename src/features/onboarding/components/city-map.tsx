"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import type { GeoJsonObject } from "geojson";
import L from "leaflet";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";

/** Brasil inteiro (antes de escolher a cidade) */
const BRASIL: L.LatLngBoundsExpression = [
  [-33.8, -73.9],
  [5.3, -34.8],
];

function FitTo({ data }: { data: GeoJsonObject | null }) {
  const map = useMap();
  useEffect(() => {
    if (!data) {
      map.fitBounds(BRASIL);
      return;
    }
    const bounds = L.geoJSON(data).getBounds();
    if (bounds.isValid()) map.flyToBounds(bounds, { padding: [16, 16], duration: 0.6 });
  }, [data, map]);
  return null;
}

/**
 * Mapa (Leaflet + OpenStreetMap, grátis) mostrando o contorno oficial da cidade
 * (malha do IBGE). Carregado só no navegador.
 */
export default function CityMap({ municipioIbge }: { municipioIbge: number | null }) {
  const [shape, setShape] = useState<{ id: number; data: GeoJsonObject } | null>(null);

  useEffect(() => {
    if (!municipioIbge) return;
    const ctrl = new AbortController();
    fetch(`https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${municipioIbge}?formato=application/vnd.geo%2Bjson&qualidade=intermediaria`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: GeoJsonObject | null) => data && setShape({ id: municipioIbge, data }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [municipioIbge]);

  const current = shape && shape.id === municipioIbge ? shape : null;

  return (
    <MapContainer bounds={BRASIL} scrollWheelZoom={false} attributionControl className="size-full" aria-label="Mapa da região escolhida">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Malha: IBGE'
        maxZoom={18}
      />
      {current && <GeoJSON key={current.id} data={current.data} style={{ color: "#1570ef", weight: 2, fillColor: "#1570ef", fillOpacity: 0.08 }} />}
      <FitTo data={current?.data ?? null} />
    </MapContainer>
  );
}
