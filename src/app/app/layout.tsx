import type { Metadata } from "next";

/** Área logada: nunca indexar. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppAreaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
