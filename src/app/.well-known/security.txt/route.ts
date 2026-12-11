import { siteConfig } from "@/config/site";

/** /.well-known/security.txt (RFC 9116): onde reportar uma falha de segurança. */
export function GET() {
  const expira = new Date(Date.now() + 365 * 864e5).toISOString();
  const corpo = [
    `Contact: mailto:${siteConfig.legal.email}`,
    `Expires: ${expira}`,
    "Preferred-Languages: pt-BR, en",
    `Canonical: ${siteConfig.url}/.well-known/security.txt`,
    `Policy: ${siteConfig.url}/termos`,
    "",
  ].join("\n");
  return new Response(corpo, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
