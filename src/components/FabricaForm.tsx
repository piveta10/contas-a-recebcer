"use client";

import { useActionState, useState } from "react";
import { salvarPedidoFabrica } from "@/lib/actions";
import { COMISSAO_PCT, comissaoDe, paraCentavosMilhar, porcento, reais } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";

/** Novo pedido da fábrica: só data e valor; a comissão aparece na hora. */
export function FabricaForm({ hoje }: { hoje: string }) {
  const [estado, acao] = useActionState(salvarPedidoFabrica, undefined);
  const [data, setData] = useState(hoje);
  const [valor, setValor] = useState("");
  const v = paraCentavosMilhar(valor) ?? 0;

  return (
    <form action={acao} style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div className="conteudo">
        <div className="campo">
          <label htmlFor="data">Data do pedido</label>
          <input id="data" name="data" type="date" className="input" max={hoje} value={data} onChange={(e) => setData(e.target.value)} required />
        </div>
        <div className="campo">
          <label htmlFor="valor">Valor do pedido (R$)</label>
          <input id="valor" name="valor" className="input" inputMode="decimal" autoComplete="off" placeholder="0,00" style={{ fontWeight: 600 }}
            value={valor} onChange={(e) => setValor(e.target.value)} required />
        </div>
        <div className="aviso" style={{ justifyContent: "space-between", alignItems: "center" }} aria-live="polite">
          <span>Comissão do vendedor<br />{porcento(COMISSAO_PCT / 100)} de {reais(v)}</span>
          <b style={{ fontSize: 20, whiteSpace: "nowrap" }}>{reais(comissaoDe(v))}</b>
        </div>
        {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      </div>
      <footer className="rodape">
        <BotaoEnviar className="btn largo">Salvar pedido</BotaoEnviar>
      </footer>
    </form>
  );
}
