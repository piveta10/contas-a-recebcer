import "server-only";
import { and, asc, desc, eq, gte, ilike, isNotNull, isNull, lte, sql, type SQL } from "drizzle-orm";
import { db, jornadas, usuarios, veiculoGastos, veiculos } from "@/db";

// Consultas do controle de veículos (motorista e admin)

export async function listarVeiculos(incluirInativos = false) {
  return db()
    .select({ id: veiculos.id, nome: veiculos.nome, placa: veiculos.placa, ativo: veiculos.ativo, emUsoPor: usuarios.nome })
    .from(veiculos)
    .leftJoin(jornadas, and(eq(jornadas.veiculoId, veiculos.id), isNull(jornadas.finalizadoEm)))
    .leftJoin(usuarios, eq(usuarios.id, jornadas.usuarioId))
    .where(incluirInativos ? undefined : eq(veiculos.ativo, true))
    .orderBy(asc(veiculos.nome), asc(veiculos.id));
}

/** Último km conhecido do veículo: km final do último dia, ou o inicial se ele está aberto ou aguardando km. */
export async function ultimoKm(veiculoId: number) {
  const [j] = await db()
    .select({ ini: jornadas.kmInicial, fim: jornadas.kmFinal })
    .from(jornadas)
    .where(eq(jornadas.veiculoId, veiculoId))
    .orderBy(desc(jornadas.id))
    .limit(1);
  return j ? (j.fim ?? j.ini) : null;
}

const gastosDe = (jornadaId: number) =>
  db()
    .select()
    .from(veiculoGastos)
    .where(and(eq(veiculoGastos.jornadaId, jornadaId), isNull(veiculoGastos.canceladoEm)))
    .orderBy(asc(veiculoGastos.id));

/** O trabalho em andamento desta pessoa (ou null), com os gastos já lançados. */
export async function jornadaAberta(usuarioId: number) {
  const [r] = await db()
    .select({ j: jornadas, veiculo: veiculos.nome, placa: veiculos.placa })
    .from(jornadas)
    .innerJoin(veiculos, eq(veiculos.id, jornadas.veiculoId))
    .where(and(eq(jornadas.usuarioId, usuarioId), isNull(jornadas.finalizadoEm)))
    .limit(1);
  return r ? { ...r.j, veiculo: r.veiculo, placa: r.placa, gastos: await gastosDe(r.j.id) } : null;
}

/** Um dia de um veículo, para o admin corrigir ou finalizar. */
export async function detalheJornada(id: number) {
  const [r] = await db()
    .select({ j: jornadas, veiculo: veiculos.nome, pessoa: usuarios.nome })
    .from(jornadas)
    .innerJoin(veiculos, eq(veiculos.id, jornadas.veiculoId))
    .innerJoin(usuarios, eq(usuarios.id, jornadas.usuarioId))
    .where(eq(jornadas.id, id))
    .limit(1);
  return r ? { ...r.j, veiculo: r.veiculo, pessoa: r.pessoa, gastos: await gastosDe(id) } : null;
}

/**
 * Mês de um veículo (só admin).
 * - Km livres: diferença entre o km final de um dia e o inicial do seguinte (rodou sem registrar).
 * - Média: pelo acumulado desde o 1º abastecimento, porque nem sempre enche o tanque. Os litros do
 *   1º ficam fora: eles é que serão gastos dali para frente.
 * - Custos: só de dias finalizados (igual ao Lucro).
 */
export async function resumoVeiculo(id: number, mes: string) {
  const [[v], linhas, gastos] = await Promise.all([
    db().select().from(veiculos).where(eq(veiculos.id, id)).limit(1),
    db()
      .select({ j: jornadas, pessoa: usuarios.nome })
      .from(jornadas)
      .innerJoin(usuarios, eq(usuarios.id, jornadas.usuarioId))
      .where(eq(jornadas.veiculoId, id))
      .orderBy(asc(jornadas.id)),
    db()
      .select({ g: veiculoGastos })
      .from(veiculoGastos)
      .innerJoin(jornadas, eq(jornadas.id, veiculoGastos.jornadaId))
      .where(and(eq(jornadas.veiculoId, id), isNull(veiculoGastos.canceladoEm))),
  ]);
  if (!v) return null;

  const dias = linhas.map((l, i) => {
    const anterior = linhas[i - 1]?.j.kmFinal ?? null;
    const salto = anterior === null ? 0 : l.j.kmInicial - anterior;
    const meus = gastos.filter((x) => x.g.jornadaId === l.j.id).map((x) => x.g);
    const soma = (tipo: string) => meus.filter((g) => g.tipo === tipo).reduce((s, g) => s + g.valorCentavos, 0);
    return {
      ...l.j,
      pessoa: l.pessoa,
      rodado: l.j.kmFinal === null ? 0 : l.j.kmFinal - l.j.kmInicial,
      livres: Math.max(0, salto),
      /** começou com km menor que o fim do dia anterior: provável erro de digitação */
      kmEstranho: salto < 0,
      /** encerrado pelo admin sem km: o próximo início preenche o km final */
      aguardandoKm: !!l.j.finalizadoEm && l.j.kmFinal === null,
      combustivel: soma("abastecimento"),
      extra: soma("extra"),
    };
  });
  const doMes = dias.filter((d) => d.data.startsWith(mes));
  const fechados = doMes.filter((d) => d.finalizadoEm);
  const total = (f: (d: (typeof dias)[number]) => number, lista = fechados) => lista.reduce((s, d) => s + f(d), 0);
  const combustivel = total((d) => d.combustivel);
  const extra = total((d) => d.extra);
  const rodado = total((d) => d.rodado);
  const livres = total((d) => d.livres, doMes);

  const abast = gastos.map((x) => x.g).filter((g) => g.tipo === "abastecimento" && g.km !== null).sort((a, b) => a.km! - b.km! || a.id - b.id);
  const kmEntre = abast.length > 1 ? abast[abast.length - 1].km! - abast[0].km! : 0;
  const litros = abast.slice(1).reduce((s, g) => s + Number(g.litros), 0);

  return {
    veiculo: v,
    dias: doMes.reverse(),
    combustivel,
    extra,
    operacional: combustivel + extra,
    rodado,
    livres,
    media: kmEntre > 0 && litros > 0 ? kmEntre / litros : null,
    custoPorKm: rodado + livres > 0 ? Math.round((combustivel + extra) / (rodado + livres)) : null,
  };
}

/** Combustível + custo extra dos dias finalizados no período (todos os veículos). Desconta do Lucro. */
export async function custoOperacional(de: string, ate: string) {
  const [r] = await db()
    .select({ n: sql<number>`coalesce(sum(${veiculoGastos.valorCentavos}), 0)::int` })
    .from(veiculoGastos)
    .innerJoin(jornadas, eq(jornadas.id, veiculoGastos.jornadaId))
    .where(and(isNull(veiculoGastos.canceladoEm), isNotNull(jornadas.finalizadoEm), gte(jornadas.data, de), lte(jornadas.data, ate)));
  return Number(r?.n ?? 0);
}

/** Relatório de abastecimentos ou custos extras (todos os veículos). Só dias finalizados, para bater com o Lucro. */
export async function listarGastos(tipo: "abastecimento" | "extra", f: { de?: string; ate?: string; busca?: string }) {
  const conds: SQL[] = [eq(veiculoGastos.tipo, tipo), isNull(veiculoGastos.canceladoEm), isNotNull(jornadas.finalizadoEm)];
  if (f.de) conds.push(gte(jornadas.data, f.de));
  if (f.ate) conds.push(lte(jornadas.data, f.ate));
  if (f.busca) conds.push(ilike(veiculoGastos.descricao, `%${f.busca.replace(/[\\%_]/g, (c) => "\\" + c)}%`));
  return db()
    .select({
      id: veiculoGastos.id,
      data: jornadas.data,
      km: veiculoGastos.km,
      litros: veiculoGastos.litros,
      descricao: veiculoGastos.descricao,
      valorCentavos: veiculoGastos.valorCentavos,
      veiculoId: veiculos.id,
      veiculo: veiculos.nome,
      placa: veiculos.placa,
      pessoa: usuarios.nome,
    })
    .from(veiculoGastos)
    .innerJoin(jornadas, eq(jornadas.id, veiculoGastos.jornadaId))
    .innerJoin(veiculos, eq(veiculos.id, jornadas.veiculoId))
    .innerJoin(usuarios, eq(usuarios.id, jornadas.usuarioId))
    .where(and(...conds))
    .orderBy(desc(jornadas.data), desc(veiculoGastos.id));
}
