/**
 * PM2: mantém o worker do WhatsApp ligado (reinicia se cair) — Windows, Linux ou Mac.
 *   pm2 start ecosystem.config.cjs   → liga
 *   pm2 logs worker                   → acompanha
 *   pm2 restart worker / pm2 stop worker
 * Roda o Node direto (sem npm) para o PM2 conseguir parar/reiniciar o processo certo no Windows.
 */
const path = require("node:path");

module.exports = {
  apps: [
    {
      name: "worker",
      cwd: path.join(__dirname, "whatsapp-worker"),
      script: "src/index.ts",
      interpreter: "node",
      interpreter_args: "--env-file=../.env.local --import tsx",
      autorestart: true,
      restart_delay: 5000,
      max_restarts: 50,
      min_uptime: "30s",
      max_memory_restart: "700M",
      kill_timeout: 10000,
      time: true,
      out_file: path.join(__dirname, "whatsapp-worker", "logs", "worker.log"),
      error_file: path.join(__dirname, "whatsapp-worker", "logs", "worker-erros.log"),
      merge_logs: true,
    },
  ],
};
