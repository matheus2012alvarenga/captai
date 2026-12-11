/** npm run receita:baixar — só baixa os ZIPs do mês (útil para deixar baixando antes). */
import { loadConfig } from "./config";
import { downloadAll, resolveMonth } from "./fonte";

const cfg = loadConfig();
resolveMonth(cfg)
  .then(async (month) => {
    const t0 = Date.now();
    await downloadAll(cfg, month);
    console.log(`\n✅ Download de ${month} completo em ${Math.round((Date.now() - t0) / 60000)} min.`);
  })
  .catch((err: unknown) => {
    console.error(`\n❌ ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
