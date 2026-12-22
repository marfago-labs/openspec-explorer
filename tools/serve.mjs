// Serves the app/ folder on http://127.0.0.1:8765 with caching disabled. No dependencies.
// For development (`npm start`); users run the `openspec-explorer` command instead (bin/openspec-explorer.mjs).
import { createServer, listen } from "../bin/server.mjs";

const port = Number(process.env.PORT) || 8765;
try { await listen(createServer(), port); }
catch (err) {
  console.error(err.code === "EADDRINUSE" ? `Port ${port} is in use. Stop what is using it, or pick another: PORT=8780 npm start` : `Could not start the server: ${err.message}`);
  process.exit(1);
}
console.log(`OpenSpec Explorer: http://localhost:${port}/index.html  (Ctrl+C to stop)`);
