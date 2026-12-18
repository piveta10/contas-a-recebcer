import { redirect } from "next/navigation";
import { exigirMotorista } from "@/lib/auth";
import { jornadaAberta } from "@/lib/veiculos";
import { Topo } from "@/components/Topo";
import { FinalizarForm } from "@/components/MotoristaForms";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const u = await exigirMotorista();
  const j = await jornadaAberta(u.id);
  if (!j) redirect("/motorista");
  return (
    <main className="tela">
      <Topo titulo="Finalizar o dia" usuario={u} voltar="/motorista" />
      <FinalizarForm kmInicial={j.kmInicial} />
    </main>
  );
}
