import { notFound } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { detalheJornada } from "@/lib/veiculos";
import { centavosParaTexto, dataBR, kmBR, litrosBR } from "@/lib/format";
import { Topo } from "@/components/Topo";
import { CorrigirDiaForm } from "@/components/CorrigirDiaForm";

export const dynamic = "force-dynamic";

export default async function CorrigirDia({ params }: { params: Promise<{ id: string; jornada: string }> }) {
  const u = await exigirAdmin();
  const p = await params;
  const id = Number(p.jornada);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const j = await detalheJornada(id);
  if (!j || j.veiculoId !== Number(p.id)) notFound();
  return (
    <main className="tela">
      <Topo titulo={`${dataBR(j.data, true)} · ${j.pessoa}`} usuario={u} voltar={`/veiculos/${j.veiculoId}?mes=${j.data.slice(0, 7)}`} />
      <CorrigirDiaForm
        id={j.id}
        aberta={!j.finalizadoEm}
        pendente={!!j.finalizadoEm && j.kmFinal === null}
        kmInicial={kmBR(j.kmInicial)}
        kmFinal={j.kmFinal === null ? "" : kmBR(j.kmFinal)}
        gastos={j.gastos.map((g) => ({
          id: g.id,
          tipo: g.tipo,
          km: g.km === null ? "" : kmBR(g.km),
          litros: g.litros === null ? "" : litrosBR(g.litros),
          descricao: g.descricao ?? "",
          valor: centavosParaTexto(g.valorCentavos),
          excluir: false,
        }))}
      />
    </main>
  );
}
