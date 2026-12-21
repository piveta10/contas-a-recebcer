"use server";

import { and, eq, isNotNull, isNull, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, jornadas, veiculoGastos, veiculos } from "@/db";
import type { Estado } from "./actions";
import { exigirAdmin, exigirMotorista } from "./auth";
import { hoje, kmBR, paraCentavos, paraKm, paraLitros } from "./format";
import { detalheJornada, jornadaAberta, ultimoKm } from "./veiculos";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => Number(fd.get(k)) || 0;
const VALOR_MAX = 2_000_000_000;
const JA_FINALIZADO = { erro: "Este dia já foi finalizado. Volte para a tela inicial." };

function duplicado(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}
const atualizarTelas = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------- motorista (e admin em "Dirigir")

export async function iniciarJornada(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirMotorista();
  const veiculoId = num(fd, "veiculoId");
  const km = paraKm(txt(fd, "km"));
  if (!veiculoId) return { erro: "Escolha o veículo." };
  if (km === null) return { erro: "Coloque o km inicial." };
  const [v] = await db().select().from(veiculos).where(and(eq(veiculos.id, veiculoId), eq(veiculos.ativo, true))).limit(1);
  if (!v) return { erro: "Veículo não encontrado." };
  const ultimo = await ultimoKm(veiculoId);
  if (ultimo !== null && km < ultimo) return { erro: `Km errado: é menor que o último km do veículo (${kmBR(ultimo)}). Confira o painel.` };
  try {
    // junto com o início: o dia "aguardando km" deste veículo recebe este km como final
    await db().batch([
      db()
        .update(jornadas)
        .set({ kmFinal: km })
        .where(and(eq(jornadas.veiculoId, veiculoId), isNotNull(jornadas.finalizadoEm), isNull(jornadas.kmFinal), lte(jornadas.kmInicial, km))),
      db().insert(jornadas).values({ veiculoId, usuarioId: u.id, data: hoje(), kmInicial: km }),
    ]);
  } catch (e) {
    // o banco garante: um veículo por pessoa e uma pessoa por veículo
    if (!duplicado(e)) throw e;
    if (!(await jornadaAberta(u.id))) return { erro: `${v.nome} já está em uso por outra pessoa.` };
  }
  atualizarTelas();
  redirect("/motorista");
}

export async function lancarAbastecimento(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirMotorista();
  const j = await jornadaAberta(u.id);
  if (!j) return JA_FINALIZADO;
  const r = lerAbastecimento(txt(fd, "km"), txt(fd, "litros"), txt(fd, "valor"), j.kmInicial);
  if ("erro" in r) return r;
  await db().insert(veiculoGastos).values({ jornadaId: j.id, tipo: "abastecimento", ...r });
  atualizarTelas();
  redirect("/motorista");
}

export async function lancarExtra(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirMotorista();
  const j = await jornadaAberta(u.id);
  if (!j) return JA_FINALIZADO;
  const r = lerExtra(txt(fd, "descricao"), txt(fd, "valor"));
  if ("erro" in r) return r;
  await db().insert(veiculoGastos).values({ jornadaId: j.id, tipo: "extra", ...r });
  atualizarTelas();
  redirect("/motorista");
}

export async function finalizarJornada(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirMotorista();
  const j = await jornadaAberta(u.id);
  if (!j) return JA_FINALIZADO;
  const km = paraKm(txt(fd, "km"));
  if (km === null) return { erro: "Coloque o km final." };
  if (km < j.kmInicial) return { erro: `Km errado: é menor que o km inicial (${kmBR(j.kmInicial)}). Confira o painel.` };
  await db()
    .update(jornadas)
    .set({ kmFinal: km, finalizadoEm: new Date(), finalizadoPor: u.id })
    .where(and(eq(jornadas.id, j.id), isNull(jornadas.finalizadoEm)));
  atualizarTelas();
  redirect("/motorista?ok=1");
}

// ---------------------------------------------------------------- leitura dos campos

function lerAbastecimento(kmTxt: string, litrosTxt: string, valorTxt: string, kmInicial: number) {
  const km = paraKm(kmTxt);
  const litros = paraLitros(litrosTxt);
  const valorCentavos = paraCentavos(valorTxt);
  if (km === null) return { erro: "Coloque o km atual." };
  if (km < kmInicial) return { erro: `Km errado: é menor que o km inicial (${kmBR(kmInicial)}). Confira o painel.` };
  if (litros === null) return { erro: "Confira os litros." };
  if (!valorCentavos || valorCentavos > VALOR_MAX) return { erro: "Confira o valor do abastecimento." };
  return { km, litros: String(litros), valorCentavos };
}

function lerExtra(descricaoTxt: string, valorTxt: string) {
  const descricao = descricaoTxt.slice(0, 200);
  const valorCentavos = paraCentavos(valorTxt);
  if (!descricao) return { erro: "Escreva o que foi." };
  if (!valorCentavos || valorCentavos > VALOR_MAX) return { erro: "Confira o valor do custo extra." };
  return { descricao, valorCentavos };
}

// ---------------------------------------------------------------- admin

export async function salvarVeiculo(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const id = num(fd, "id");
  const nome = txt(fd, "nome").replace(/\s+/g, " ").slice(0, 60);
  const placa = txt(fd, "placa").toUpperCase().replace(/\s+/g, "").slice(0, 10);
  if (!nome) return { erro: "Coloque o nome do veículo." };
  if (placa.length < 7) return { erro: "Confira a placa (ex.: QJJ-4B03)." };
  try {
    if (id) await db().update(veiculos).set({ nome, placa }).where(eq(veiculos.id, id));
    else await db().insert(veiculos).values({ nome, placa });
  } catch (e) {
    if (duplicado(e)) return { erro: `A placa ${placa} já está cadastrada.` };
    throw e;
  }
  atualizarTelas();
  redirect("/veiculos");
}

export async function alternarVeiculo(fd: FormData) {
  await exigirAdmin();
  const id = num(fd, "id");
  const [v] = await db().select().from(veiculos).where(eq(veiculos.id, id)).limit(1);
  if (v) await db().update(veiculos).set({ ativo: !v.ativo }).where(eq(veiculos.id, id));
  atualizarTelas();
  redirect("/veiculos");
}

/** Admin encerra sem km o dia que o motorista esqueceu: o veículo fica livre e os gastos já entram no Lucro. */
export async function encerrarSemKm(fd: FormData) {
  const u = await exigirAdmin();
  const j = await detalheJornada(num(fd, "id"));
  if (!j) return;
  await db()
    .update(jornadas)
    .set({ finalizadoEm: new Date(), finalizadoPor: u.id })
    .where(and(eq(jornadas.id, j.id), isNull(jornadas.finalizadoEm)));
  atualizarTelas();
  redirect(`/veiculos/${j.veiculoId}?mes=${j.data.slice(0, 7)}`);
}

type GastoForm = { id: number; excluir?: boolean; km?: string; litros?: string; descricao?: string; valor?: string };

/** Admin corrige km e gastos de um dia. Num dia em andamento, preencher o km final finaliza pelo motorista. */
export async function corrigirJornada(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirAdmin();
  const j = await detalheJornada(num(fd, "id"));
  if (!j) return { erro: "Dia não encontrado." };
  const kmInicial = paraKm(txt(fd, "kmInicial"));
  const finalTxt = txt(fd, "kmFinal");
  const kmFinal = finalTxt ? paraKm(finalTxt) : null;
  if (kmInicial === null) return { erro: "Confira o km inicial." };
  // vazio só vale em dia aberto ou "aguardando km"
  if (finalTxt ? kmFinal === null : j.finalizadoEm && j.kmFinal !== null) return { erro: "Confira o km final." };
  if (kmFinal !== null && kmFinal < kmInicial) return { erro: "Km errado: o km final é menor que o inicial." };

  let itens: GastoForm[];
  try {
    itens = JSON.parse(String(fd.get("gastos") ?? "[]"));
    if (!Array.isArray(itens)) throw new Error();
  } catch {
    return { erro: "Lançamentos inválidos." };
  }

  const agora = new Date();
  const comandos = [];
  for (const g of j.gastos) {
    const f = itens.find((x) => Number(x?.id) === g.id);
    if (!f) continue; // lançado depois que a tela abriu: não mexe
    const alvo = and(eq(veiculoGastos.id, g.id), eq(veiculoGastos.jornadaId, j.id));
    if (f.excluir) {
      comandos.push(db().update(veiculoGastos).set({ canceladoPor: u.id, canceladoEm: agora }).where(alvo));
      continue;
    }
    const r =
      g.tipo === "abastecimento"
        ? lerAbastecimento(String(f.km ?? ""), String(f.litros ?? ""), String(f.valor ?? ""), kmInicial)
        : lerExtra(String(f.descricao ?? "").trim(), String(f.valor ?? ""));
    if ("erro" in r) return r;
    comandos.push(db().update(veiculoGastos).set(r).where(alvo));
  }
  // se o motorista finalizou enquanto a tela estava aberta, o km dele não é apagado
  const fechar = kmFinal !== null ? { kmFinal, ...(j.finalizadoEm ? {} : { finalizadoEm: agora, finalizadoPor: u.id }) } : {};
  await db().batch([db().update(jornadas).set({ kmInicial, ...fechar }).where(eq(jornadas.id, j.id)), ...comandos]);
  atualizarTelas();
  redirect(`/veiculos/${j.veiculoId}?mes=${j.data.slice(0, 7)}`);
}
