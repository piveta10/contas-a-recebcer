import { redirect } from "next/navigation";
import { exigirMotorista } from "@/lib/auth";
import { jornadaAberta } from "@/lib/veiculos";
import { Topo } from "@/components/Topo";
import { ExtraForm } from "@/components/MotoristaForms";

export const dynamic = "force-dynamic";

export default async function Pagina() {
  const u = await exigirMotorista();
  if (!(await jornadaAberta(u.id))) redirect("/motorista");
  return (
    <main className="tela">
      <Topo titulo="Custo extra" usuario={u} voltar="/motorista" />
      <ExtraForm />
    </main>
  );
}
