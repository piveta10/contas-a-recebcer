import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

neonConfig.webSocketConstructor = ws;

const globalParaDb = globalThis as unknown as { pool?: Pool };

function criarPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL não configurada (veja o README).");
  }
  return new Pool({ connectionString: process.env.DATABASE_URL });
}

let _db: ReturnType<typeof drizzle<typeof schema>> | undefined;

// Conexão criada só no primeiro uso (o build não precisa do banco)
export function db() {
  if (!_db) {
    globalParaDb.pool ??= criarPool();
    _db = drizzle({ client: globalParaDb.pool, schema });
  }
  return _db;
}

export * from "./schema";
