"use client";

import { useState } from "react";
import { excluirGasto } from "@/lib/actions";
import { dataBR, reais } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";
import { IcLixo } from "./Icones";

/** Gasto na lista do mês. Não tem edição: só excluir, com confirmação. */
export function ItemGasto({ id, nome, data, valorCentavos }: { id: number; nome: string; data: string; valorCentavos: number }) {
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ overflowWrap: "anywhere" }}>{nome}</b>
          <div className="dica">{dataBR(data)}</div>
        </div>
        <b style={{ whiteSpace: "nowrap" }}>{reais(valorCentavos)}</b>
        {!confirmar && (
          <button type="button" className="icone-btn" style={{ color: "var(--vermelho)", marginRight: -8 }}
            aria-label={`Excluir ${nome} de ${dataBR(data)}, ${reais(valorCentavos)}`} onClick={() => setConfirmar(true)}>
            <IcLixo size={20} />
          </button>
        )}
      </div>
      {confirmar && (
        <form action={excluirGasto} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="hidden" name="id" value={id} />
          <span style={{ fontSize: 14 }}>Excluir este gasto? Ele sai da soma e do Lucro.</span>
          <div className="linha">
            <button type="button" className="btn sec peq" style={{ height: 44 }} onClick={() => setConfirmar(false)}>Não</button>
            <BotaoEnviar className="btn perigo peq" style={{ height: 44 }}>Sim, excluir</BotaoEnviar>
          </div>
        </form>
      )}
    </div>
  );
}
