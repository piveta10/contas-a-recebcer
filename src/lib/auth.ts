import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db, usuarios } from "@/db";

const COOKIE = "fiado_sessao";
const DURACAO_DIAS = 30;

function chave() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET ausente ou curto (mín. 32 caracteres).");
  return new TextEncoder().encode(s);
}

export type Usuario = {
  id: number;
  nome: string;
  login: string;
  papel: "admin" | "operador" | "motorista";
  trocarSenha: boolean;
};

export async function criarSessao(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_DIAS}d`)
    .sign(chave());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_DIAS * 24 * 60 * 60,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

/** Lê o usuário logado direto do banco (assim um usuário desativado perde o acesso na hora). */
export async function usuarioAtual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave());
    const uid = Number(payload.uid);
    const [u] = await db().select().from(usuarios).where(eq(usuarios.id, uid)).limit(1);
    if (!u || !u.ativo) return null;
    return { id: u.id, nome: u.nome, login: u.login, papel: u.papel, trocarSenha: u.trocarSenha };
  } catch {
    return null;
  }
}

/** Exige login de admin ou operador. Senha pendente vai para /senha; o motorista só tem a tela dele. */
export async function exigirUsuario(opts?: { permitirTrocaPendente?: boolean }): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (u.trocarSenha && !opts?.permitirTrocaPendente) redirect("/senha");
  // com permitirTrocaPendente é só a tela de trocar a senha, que o motorista também usa
  if (u.papel === "motorista" && !opts?.permitirTrocaPendente) redirect("/motorista");
  return u;
}

/** Telas do motorista: entra o motorista e o admin (Menu › Dirigir). O operador não. */
export async function exigirMotorista(): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (u.trocarSenha) redirect("/senha");
  if (u.papel === "operador") redirect("/");
  return u;
}

export async function exigirAdmin(): Promise<Usuario> {
  const u = await exigirUsuario();
  if (u.papel !== "admin") redirect("/");
  return u;
}
