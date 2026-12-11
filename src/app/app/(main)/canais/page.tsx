import type { Metadata } from "next";
import { ChannelsPage } from "@/features/whatsapp/components/channels-page";

export const metadata: Metadata = { title: "Seus canais", robots: { index: false } };

/** Lista de números de WhatsApp (os dados vêm do ChannelsProvider do layout, em tempo real). */
export default function CanaisPage() {
  return <ChannelsPage />;
}
