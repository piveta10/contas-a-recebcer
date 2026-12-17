"use client";

import { useState } from "react";
import { excluirPedidoFabrica } from "@/lib/actions";
import { dataBR, reais } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";
import { IcLixo } from "./Icones";

/** Pedido da fábrica na lista. Não tem edição: só excluir, com confirmação. */
export function ItemFabrica({ id, data, valorCentavos, comissaoCentavos, pct }: {
  id: number; data: string; valorCentavos: number; comissaoCentavos: number; pct: string;
}) {
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ flex: 1 }}>{dataBR(data)}</b>
        <div style={{ textAlign: "right" }}>
          <b>{reais(valorCentavos)}</b>
          <div className="dica">comissão {pct}: {reais(comissaoCentavos)}</div>
        </div>
        {!confirmar && (
          <button type="button" className="icone-btn" style={{ color: "var(--vermelho)", marginRight: -8 }}
            aria-label={`Excluir pedido de ${dataBR(data)}, ${reais(valorCentavos)}`} onClick={() => setConfirmar(true)}>
            <IcLixo size={20} />
          </button>
        )}
      </div>
      {confirmar && (
        <form action={excluirPedidoFabrica} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="hidden" name="id" value={id} />
          <span style={{ fontSize: 14 }}>Excluir este pedido? A comissão sai da soma e do Lucro.</span>
          <div className="linha">
            <button type="button" className="btn sec peq" style={{ height: 44 }} onClick={() => setConfirmar(false)}>Não</button>
            <BotaoEnviar className="btn perigo peq" style={{ height: 44 }}>Sim, excluir</BotaoEnviar>
          </div>
        </form>
      )}
    </div>
  );
}
