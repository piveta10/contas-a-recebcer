import { exigirAdmin } from "@/lib/auth";
import { hoje } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { GastoForm } from "@/components/GastoForm";

export const dynamic = "force-dynamic";

export default async function NovoGasto() {
  const u = await exigirAdmin();
  return (
    <main className="tela">
      <Topo titulo="Lançar gasto" usuario={u} voltar="/gastos" />
      <GastoForm hoje={hoje()} />
    </main>
  );
}
