import { resolveAppVersion } from "./app-version.js";
import { buildApp } from "./app.js";

const port = Number.parseInt(process.env.PORT ?? "3001", 10);
const host = process.env.HOST ?? "0.0.0.0";
const fontPackRoot = process.env.FONT_PACK_ROOT?.trim();
const engineUrl = process.env.ENGINE_SERVER_URL?.trim();
const engineApiKey = process.env.ENGINE_SERVER_API_KEY?.trim();

const app = buildApp({
  prewarmEngine: true,
  ...(engineUrl ? { engineUrl } : {}),
  ...(engineApiKey ? { engineApiKey } : {}),
  ...(fontPackRoot
    ? {
        fontPacks: {
          roots: [fontPackRoot],
          appVersion: resolveAppVersion()
        }
      }
    : {})
});

async function start() {
  try {
    await app.listen({ port, host });
  } catch (error) {
    app.log.error(error);
    process.exitCode = 1;
  }
}

void start();
