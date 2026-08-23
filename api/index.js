// Entrypoint de la función serverless. Vercel toma el default export como la app de
// Express; `backend/src/index.ts` no sirve aquí porque llama a `listen()` y no exporta
// nada. Se reexporta el backend ya compilado en vez de dejar que Vercel compile el
// TypeScript por su cuenta: `backend/tsconfig.json` (module node16 + CommonJS) y el
// cliente Prisma con `moduleFormat = "cjs"` sólo encajan con el `tsc` del workspace.
module.exports = require("../backend/dist/app").default;
