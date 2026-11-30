import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Conexão pelo modo HTTP do Neon (recomendado para Vercel: sem WebSocket).
// Gravações com várias etapas usam db().batch([...]), que roda tudo numa transação.

function urlDoBanco() {
  const bruta = process.env.DATABASE_URL;
  if (!bruta) throw new Error("DATABASE_URL não configurada (veja o README).");
  try {
    const u = new URL(bruta);
    u.searchParams.delete("channel_binding"); // não usado no modo HTTP
    return u.toString();
  } catch {
    return bruta;
  }
}

let _db: ReturnType<typeof criar> | undefined;
const criar = () => drizzle({ client: neon(urlDoBanco()), schema });

// Conexão criada só no primeiro uso (o build não precisa do banco)
export function db() {
  _db ??= criar();
  return _db;
}

export * from "./schema";
