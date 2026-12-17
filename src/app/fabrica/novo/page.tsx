import { exigirAdmin } from "@/lib/auth";
import { hoje } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { FabricaForm } from "@/components/FabricaForm";

export const dynamic = "force-dynamic";

export default async function NovoPedidoFabrica() {
  const u = await exigirAdmin();
  return (
    <main className="tela">
      <Topo titulo="Novo pedido da fábrica" usuario={u} voltar="/fabrica" />
      <FabricaForm hoje={hoje()} />
    </main>
  );
}
