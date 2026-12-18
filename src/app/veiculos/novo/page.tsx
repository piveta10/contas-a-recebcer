import { alternarVeiculo, salvarVeiculo } from "@/lib/acoes-veiculos";
import { exigirAdmin } from "@/lib/auth";
import { listarVeiculos } from "@/lib/veiculos";
import { Topo } from "@/components/Topo";
import { BotaoEnviar, FormAcao } from "@/components/FormAcao";

export const dynamic = "force-dynamic";

/** Cadastro (sem id) ou edição (?id=) de veículo. */
export default async function CadastroVeiculo({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const u = await exigirAdmin();
  const { id } = await searchParams;
  const v = id ? (await listarVeiculos(true)).find((x) => x.id === Number(id)) : undefined;
  return (
    <main className="tela">
      <Topo titulo={v ? "Editar veículo" : "Cadastrar veículo"} usuario={u} voltar={v ? `/veiculos/${v.id}` : "/veiculos"} />
      <div className="conteudo">
        <FormAcao acao={salvarVeiculo} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <input type="hidden" name="id" value={v?.id ?? ""} />
          <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" className="input" defaultValue={v?.nome} placeholder="Ex.: Saveiro" maxLength={60} required /></div>
          <div className="campo"><label htmlFor="placa">Placa</label><input id="placa" name="placa" className="input" defaultValue={v?.placa} placeholder="Ex.: QJJ-4B03" autoCapitalize="characters" autoComplete="off" maxLength={10} required /></div>
          <BotaoEnviar className="btn largo">Salvar veículo</BotaoEnviar>
        </FormAcao>
        {v && (
          <form action={alternarVeiculo}>
            <input type="hidden" name="id" value={v.id} />
            <BotaoEnviar className="btn sec largo">{v.ativo ? "Desativar (guarda o histórico)" : "Reativar"}</BotaoEnviar>
          </form>
        )}
      </div>
    </main>
  );
}
