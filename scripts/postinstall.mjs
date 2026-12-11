// Depois do `npm install`: instala também as dependências do worker do WhatsApp.
// Na Vercel (só o site) isso é pulado — o worker roda em outra máquina, ligada 24h.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

if (process.env.VERCEL || process.env.SKIP_WORKER_INSTALL) {
  console.log("↷ Pulando a instalação do worker (deploy só do site).");
} else if (existsSync("whatsapp-worker/package.json")) {
  execSync("npm --prefix whatsapp-worker install --no-audit --no-fund", { stdio: "inherit" });
}
