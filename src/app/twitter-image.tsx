import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";
import { BrandMark } from "@/features/landing/brand-mark";

export const alt = `${siteConfig.name} — Prospecção automática pelo WhatsApp`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagem que aparece ao compartilhar o link (WhatsApp, LinkedIn, X…). Gerada pelo Next, sem serviço externo. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          backgroundColor: "#0e0f12",
          backgroundImage: "radial-gradient(circle at 85% 15%, rgba(19,102,224,0.55), transparent 45%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 600 }}>
          <BrandMark size={52} />
          {siteConfig.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Seus próximos clientes já existem.</div>
          <div style={{ fontSize: 34, color: "#b4b4ba", lineHeight: 1.3 }}>
            Encontre empresas, envie mensagens pelo seu WhatsApp e organize as respostas num CRM.
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 24, color: "#b4b4ba" }}>
          <span>Base da Receita Federal</span>·<span>Anti-bloqueio</span>·<span>{siteConfig.trialDays} dias grátis</span>
        </div>
      </div>
    ),
    size,
  );
}
