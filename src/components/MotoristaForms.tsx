"use client";

import { useActionState, useState } from "react";
import { finalizarJornada, iniciarJornada, lancarAbastecimento, lancarExtra } from "@/lib/acoes-veiculos";
import { KM_AVISO, kmBR, paraCentavos, paraKm, paraLitros, reais } from "@/lib/format";
import { CampoGrande } from "./CampoGrande";
import { BotaoEnviar } from "./FormAcao";
import { IcAlerta, IcCarro, IcCheck } from "./Icones";

const FORM = { flex: 1, display: "flex", flexDirection: "column" } as const;
const Erro = ({ msg }: { msg?: string }) => (msg ? <p className="erro" role="alert" style={{ fontSize: 16, fontWeight: 600 }}>{msg}</p> : null);

type Veic = { id: number; nome: string; placa: string; emUsoPor: string | null };

export function IniciarForm({ veiculos }: { veiculos: Veic[] }) {
  const [estado, acao] = useActionState(iniciarJornada, undefined);
  const livres = veiculos.filter((v) => !v.emUsoPor);
  const [veiculoId, setVeiculo] = useState(livres.length === 1 ? livres[0].id : 0);
  const [km, setKm] = useState("");
  return (
    <form action={acao} style={FORM}>
      <div className="conteudo" style={{ gap: 16 }}>
        <div role="radiogroup" aria-label="Veículo" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="rotulo" style={{ fontSize: 15 }}>Qual veículo?</span>
          {veiculos.map((v) => (
            <label key={v.id} className={`veiculo-opcao${v.id === veiculoId ? " ativo" : ""}`} style={v.emUsoPor ? { opacity: 0.55 } : undefined}>
              <input type="radio" name="veiculoId" value={v.id} checked={v.id === veiculoId} disabled={!!v.emUsoPor} onChange={() => setVeiculo(v.id)} />
              <IcCarro size={26} />
              <span><b>{v.nome}</b><br /><small>{v.placa}{v.emUsoPor ? ` · em uso por ${v.emUsoPor}` : ""}</small></span>
            </label>
          ))}
          {veiculos.length === 0 && <div className="aviso">Nenhum veículo cadastrado. Peça ao admin para cadastrar.</div>}
        </div>
        <CampoGrande id="km" rotulo="Km inicial" valor={km} mudar={setKm} modo="numeric" dica="Km do painel" />
        <Erro msg={estado?.erro} />
      </div>
      <footer className="rodape"><BotaoEnviar className="btn largo grande verde">Iniciar trabalho</BotaoEnviar></footer>
    </form>
  );
}

export function AbastecerForm() {
  const [estado, acao] = useActionState(lancarAbastecimento, undefined);
  const [km, setKm] = useState("");
  const [litros, setLitros] = useState("");
  const [valor, setValor] = useState("");
  const l = paraLitros(litros);
  const v = paraCentavos(valor);
  return (
    <form action={acao} style={FORM}>
      <div className="conteudo" style={{ gap: 16 }}>
        <CampoGrande id="km" rotulo="Km atual" valor={km} mudar={setKm} modo="numeric" dica="Km do painel" />
        <CampoGrande id="litros" rotulo="Litros" valor={litros} mudar={setLitros} dica="Ex.: 20,35" />
        <CampoGrande id="valor" rotulo="Valor total (R$)" valor={valor} mudar={setValor} dica="Ex.: 120,50" />
        <div className="aviso info" style={{ justifyContent: "space-between", alignItems: "center", fontSize: 15 }} aria-live="polite">
          <span>Preço do litro</span><b style={{ fontSize: 20 }}>{l && v ? reais(Math.round(v / l)) : "—"}</b>
        </div>
        <Erro msg={estado?.erro} />
      </div>
      <footer className="rodape"><BotaoEnviar className="btn largo grande">Salvar abastecimento</BotaoEnviar></footer>
    </form>
  );
}

export function ExtraForm() {
  const [estado, acao] = useActionState(lancarExtra, undefined);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  return (
    <form action={acao} style={FORM}>
      <div className="conteudo" style={{ gap: 16 }}>
        <CampoGrande id="descricao" rotulo="O que foi?" valor={descricao} mudar={setDescricao} modo="text" dica="Ex.: pneu furado" />
        <CampoGrande id="valor" rotulo="Valor (R$)" valor={valor} mudar={setValor} dica="Ex.: 50,00" />
        <Erro msg={estado?.erro} />
      </div>
      <footer className="rodape"><BotaoEnviar className="btn largo grande">Salvar custo</BotaoEnviar></footer>
    </form>
  );
}

/** Km final: trava se for menor que o inicial e sempre confirma quanto rodou (com alerta acima de 500 km). */
export function FinalizarForm({ kmInicial }: { kmInicial: number }) {
  const [estado, acao] = useActionState(finalizarJornada, undefined);
  const [km, setKm] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const n = paraKm(km);
  const menor = n !== null && n < kmInicial;
  const rodado = n === null ? 0 : n - kmInicial;
  const alto = rodado > KM_AVISO;
  return (
    <>
      <form style={FORM} onSubmit={(e) => { e.preventDefault(); if (n !== null && !menor) setConfirmar(true); }}>
        <div className="conteudo" style={{ gap: 16 }}>
          <div className="card" style={{ display: "flex", justifyContent: "space-between", fontSize: 16 }}>
            <span style={{ color: "var(--suave)" }}>Km inicial</span><b>{kmBR(kmInicial)}</b>
          </div>
          <CampoGrande id="km" rotulo="Km final" valor={km} mudar={setKm} modo="numeric" dica="Km do painel" />
          {menor && <Erro msg={`Km errado: é menor que o km inicial (${kmBR(kmInicial)}). Confira o painel.`} />}
          <Erro msg={menor ? undefined : estado?.erro} />
        </div>
        <footer className="rodape"><button type="submit" className="btn largo grande perigo" disabled={n === null || menor}>Finalizar</button></footer>
      </form>
      {confirmar && n !== null && (
        <div className="folha-fundo" style={{ alignItems: "center", padding: 16 }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="pergunta" className="confirma-km">
            <span style={{ color: alto ? "var(--laranja)" : "var(--verde)" }}>{alto ? <IcAlerta size={48} /> : <IcCheck size={44} />}</span>
            <h2 id="pergunta">Rodou {kmBR(rodado)} km hoje. É esse mesmo?</h2>
            <div className="quadro">
              <div><span>Km inicial</span><b>{kmBR(kmInicial)}</b></div>
              <div><span>Km final</span><b>{kmBR(n)}</b></div>
            </div>
            <form action={(fd) => { setConfirmar(false); acao(fd); }} className="linha" style={{ width: "100%" }}>
              <input type="hidden" name="km" value={km} />
              <button type="button" className="btn sec grande" style={{ padding: 0 }} onClick={() => setConfirmar(false)}>Não, corrigir</button>
              <BotaoEnviar className="btn grande verde" style={{ padding: 0 }}>Sim, finalizar</BotaoEnviar>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
