"use client";

import { useActionState, useState } from "react";
import { corrigirJornada } from "@/lib/acoes-veiculos";
import { KM_AVISO, kmBR, paraKm } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";
import { IcLixo } from "./Icones";

type Gasto = { id: number; tipo: "abastecimento" | "extra"; km: string; litros: string; descricao: string; valor: string; excluir: boolean };

/** Admin: corrige km e gastos do dia, exclui lançamentos ou finaliza pelo motorista. */
export function CorrigirDiaForm({ id, aberta, pendente = false, kmInicial, kmFinal, gastos }: {
  id: number; aberta: boolean; pendente?: boolean; kmInicial: string; kmFinal: string; gastos: Gasto[];
}) {
  const [estado, acao] = useActionState(corrigirJornada, undefined);
  const [ini, setIni] = useState(kmInicial);
  const [fim, setFim] = useState(kmFinal);
  const [lista, setLista] = useState(gastos);
  const mudar = (gid: number, m: Partial<Gasto>) => setLista((l) => l.map((g) => (g.id === gid ? { ...g, ...m } : g)));
  const a = paraKm(ini), b = paraKm(fim);
  const rodado = a !== null && b !== null ? b - a : null;

  const campo = (g: Gasto, k: "km" | "litros" | "descricao" | "valor", rotulo: string, modo: "numeric" | "decimal" | "text") => (
    <div className="campo">
      <label htmlFor={`${k}${g.id}`} className="dica">{rotulo}</label>
      <input id={`${k}${g.id}`} className="input peq" inputMode={modo} autoComplete="off" maxLength={k === "descricao" ? 200 : 20} value={g[k]} onChange={(e) => mudar(g.id, { [k]: e.target.value })} required />
    </div>
  );

  return (
    <form action={acao} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="gastos" value={JSON.stringify(lista)} />
      <div className="conteudo">
        {aberta && <div className="aviso" style={{ background: "var(--verde-claro)", borderColor: "#abefc6", color: "var(--verde)" }}>Em andamento. Para finalizar pelo motorista, coloque o km final e salve.</div>}
        {pendente && <div className="aviso">Aguardando km: o km final vem sozinho do próximo início deste veículo. Se já souber, digite e salve.</div>}
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <b>Km do dia</b>
            {rodado !== null && <span className={rodado < 0 ? "vencida-txt" : rodado > KM_AVISO ? "hoje-txt" : "dica"} aria-live="polite">{rodado < 0 ? "km final menor que o inicial" : `rodou ${kmBR(rodado)} km${rodado > KM_AVISO ? ", confira" : ""}`}</span>}
          </div>
          <div className="linha">
            <div className="campo"><label htmlFor="kmInicial" className="dica">Km inicial</label><input id="kmInicial" name="kmInicial" className="input peq" inputMode="numeric" autoComplete="off" value={ini} onChange={(e) => setIni(e.target.value)} required /></div>
            <div className="campo"><label htmlFor="kmFinal" className="dica">Km final</label><input id="kmFinal" name="kmFinal" className="input peq" inputMode="numeric" autoComplete="off" value={fim} onChange={(e) => setFim(e.target.value)} required={!aberta && !pendente} /></div>
          </div>
        </div>
        {lista.map((g) => (
          <div key={g.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
              <b style={g.excluir ? { textDecoration: "line-through", color: "var(--suave)" } : undefined}>{g.tipo === "extra" ? "Custo extra" : "Abastecimento"}</b>
              {g.excluir
                ? <button type="button" className="btn sec peq" style={{ height: 44 }} onClick={() => mudar(g.id, { excluir: false })}>Desfazer</button>
                : <button type="button" className="icone-btn" style={{ color: "var(--vermelho)" }} aria-label={`Excluir ${g.tipo === "extra" ? g.descricao : "abastecimento"}`} onClick={() => mudar(g.id, { excluir: true })}><IcLixo size={20} /></button>}
            </div>
            {g.excluir
              ? <span className="erro" style={{ margin: 0 }}>Vai ser excluído quando você salvar.</span>
              : g.tipo === "extra"
                ? <div className="linha">{campo(g, "descricao", "O que foi", "text")}{campo(g, "valor", "Valor (R$)", "decimal")}</div>
                : <div className="linha">{campo(g, "km", "Km", "numeric")}{campo(g, "litros", "Litros", "decimal")}{campo(g, "valor", "Valor (R$)", "decimal")}</div>}
          </div>
        ))}
        {lista.length === 0 && <p className="dica" style={{ textAlign: "center" }}>Nenhum gasto lançado neste dia.</p>}
        {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      </div>
      <footer className="rodape"><BotaoEnviar className="btn largo">{aberta && fim.trim() ? "Salvar e finalizar" : "Salvar correção"}</BotaoEnviar></footer>
    </form>
  );
}
