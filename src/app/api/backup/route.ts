import { db, clientes, contaItens, contas, gastos, jornadas, pagamentos, pedidosFabrica, solicitacoes, tintas, usuarios, veiculoGastos, veiculos } from "@/db";
import { usuarioAtual } from "@/lib/auth";
import { hoje } from "@/lib/format";

// Backup completo em JSON (somente admin). Senhas não são exportadas.
export async function GET() {
  const u = await usuarioAtual();
  if (!u || u.papel !== "admin") return new Response("Acesso negado", { status: 403 });
  const d = db();
  const dados = {
    geradoEm: new Date().toISOString(),
    usuarios: await d.select({ id: usuarios.id, nome: usuarios.nome, login: usuarios.login, papel: usuarios.papel, ativo: usuarios.ativo }).from(usuarios),
    clientes: await d.select().from(clientes),
    tintas: await d.select().from(tintas),
    contas: await d.select().from(contas),
    pagamentos: await d.select().from(pagamentos),
    pedidosFabrica: await d.select().from(pedidosFabrica),
    veiculos: await d.select().from(veiculos),
    jornadas: await d.select().from(jornadas),
    veiculoGastos: await d.select().from(veiculoGastos),
    gastos: await d.select().from(gastos),
    contaItens: await d.select().from(contaItens),
    solicitacoes: await d.select().from(solicitacoes),
  };
  return new Response(JSON.stringify(dados, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-fiado-${hoje()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
