import { ImageResponse } from "next/og";
import { BrandMark } from "@/features/landing/brand-mark";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Favicon/ícone gerado no build (sem arquivo de imagem). */
export default function Icon() {
  return new ImageResponse(<BrandMark size={512} />, size);
}
