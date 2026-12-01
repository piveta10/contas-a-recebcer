import { exigirUsuario } from "@/lib/auth";
import { listarClientes, listarTintas } from "@/lib/consultas";
import { hoje } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { ContaForm } from "@/components/ContaForm";

export const dynamic = "force-dynamic";

export default async function NovaConta() {
  const u = await exigirUsuario();
  const [clientes, tintas] = await Promise.all([listarClientes(), listarTintas()]);
  return (
    <main className="tela">
      <Topo titulo="Novo pedido" usuario={u} voltar="/" />
      {tintas.length === 0 && (
        <div className="conteudo" style={{ flex: 0 }}>
          <div className="aviso">Nenhuma tinta cadastrada ainda. {u.papel === "admin" ? "Cadastre em Menu › Tintas." : "Peça ao admin para cadastrar."}</div>
        </div>
      )}
      <ContaForm
        clientes={clientes.map(({ id, nome }) => ({ id, nome }))}
        tintas={tintas.map(({ id, codigo, nome, valorCentavos }) => ({ id, codigo, nome, valorCentavos }))}
        hoje={hoje()}
      />
    </main>
  );
}
