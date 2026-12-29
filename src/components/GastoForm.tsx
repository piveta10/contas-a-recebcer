"use client";

import { useActionState, useState } from "react";
import { salvarGasto } from "@/lib/actions";
import { BotaoEnviar } from "./FormAcao";

/** Lançar gasto: salário do motorista (semanal) ou outro. Entra direto no custo operacional. */
export function GastoForm({ hoje }: { hoje: string }) {
  const [estado, acao] = useActionState(salvarGasto, undefined);
  const [tipo, setTipo] = useState<"salario" | "outro">("salario");
  const [descricao, setDescricao] = useState("");
  const [data, setData] = useState(hoje);
  const [valor, setValor] = useState("");

  return (
    <form action={acao} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <input type="hidden" name="tipo" value={tipo} />
      <div className="conteudo">
        <div className="campo" role="group" aria-labelledby="oque">
          <span id="oque" className="rotulo">O que foi</span>
          <div className="chips">
            <button type="button" aria-pressed={tipo === "salario"} className={`chip${tipo === "salario" ? " ativo" : ""}`} onClick={() => setTipo("salario")}>Salário do motorista</button>
            <button type="button" aria-pressed={tipo === "outro"} className={`chip${tipo === "outro" ? " ativo" : ""}`} onClick={() => setTipo("outro")}>Outro gasto</button>
          </div>
        </div>
        {tipo === "outro" && (
          <div className="campo">
            <label htmlFor="descricao">Descrição do gasto</label>
            <input id="descricao" name="descricao" className="input" maxLength={100} autoComplete="off" placeholder="Ex.: conserto do compressor"
              value={descricao} onChange={(e) => setDescricao(e.target.value)} required />
          </div>
        )}
        <div className="campo">
          <label htmlFor="data">Data do pagamento</label>
          <input id="data" name="data" type="date" className="input" max={hoje} value={data} onChange={(e) => setData(e.target.value)} required />
        </div>
        <div className="campo">
          <label htmlFor="valor">Valor (R$)</label>
          <input id="valor" name="valor" className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" style={{ fontWeight: 600 }}
            value={valor} onChange={(e) => setValor(e.target.value)} required />
        </div>
        <div className="aviso"><span>Entra direto no <b>custo operacional</b> e desconta do Lucro na data do pagamento.</span></div>
        {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      </div>
      <footer className="rodape">
        <BotaoEnviar className="btn largo">Salvar gasto</BotaoEnviar>
      </footer>
    </form>
  );
}
