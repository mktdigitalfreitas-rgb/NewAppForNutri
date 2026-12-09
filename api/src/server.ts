import { assertProductionConfig, config } from './config.js';
import { buildApp } from './app.js';

assertProductionConfig();

const app = await buildApp();

try {
  await app.listen({ port: config.port, host: '0.0.0.0' });
  app.log.info(
    `NutriApp API em http://localhost:${config.port} ` +
      `(${config.env}, fotos: ${app.photos.kind}, IA: ${config.analysis.apiKey ? 'ligada' : 'modo simulado'})`,
  );
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.log.info(`${signal} recebido, encerrando…`);
    void app.close().then(() => process.exit(0));
  });
}
