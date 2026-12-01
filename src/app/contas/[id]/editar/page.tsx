import { notFound, redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { detalheConta, listarClientes, listarTintas } from "@/lib/consultas";
import { hoje } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ContaForm } from "@/components/ContaForm";

export const dynamic = "force-dynamic";

export default async function EditarConta({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const c = await detalheConta(id);
  if (!c) notFound();
  if (c.status !== "aberta" || c.pendente) redirect(`/contas/${id}`);

  const [clientes, tintas] = await Promise.all([listarClientes(), listarTintas(true)]);
  return (
    <main className="tela">
      <Topo titulo={`Editar pedido nº ${id}`} usuario={u} voltar={`/contas/${id}`} />
      <ContaForm
        clientes={clientes.map(({ id, nome }) => ({ id, nome }))}
        tintas={tintas.map(({ id, codigo, nome, valorCentavos }) => ({ id, codigo, nome, valorCentavos }))}
        hoje={hoje()}
        pedido={u.papel !== "admin"}
        inicial={{
          contaId: c.id,
          cliente: { id: c.clienteId, nome: c.clienteNome },
          vencimento: c.vencimento,
          observacao: c.observacao,
          itens: c.itens.map((i) => ({ codigo: i.codigo, quantidade: i.quantidade, valorCentavos: i.valorCentavos })),
        }}
      />
    </main>
  );
}
