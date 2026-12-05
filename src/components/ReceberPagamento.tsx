"use client";

import { useState } from "react";
import { receberPagamento } from "@/lib/actions";
import { paraCentavos, reais } from "@/lib/format";
import { BotaoEnviar, FormAcao } from "./FormAcao";
import { IcX } from "./Icones";

/** Botão "Receber pagamento" + folha de baixo para receber tudo ou parte. */
export function ReceberPagamento({
  contaId,
  cliente,
  falta,
  admin,
  hoje,
}: {
  contaId: number;
  cliente: string;
  falta: number; // centavos
  admin: boolean;
  hoje: string; // AAAA-MM-DD
}) {
  const [aberta, setAberta] = useState(false);
  const [modo, setModo] = useState<"tudo" | "parte">("tudo");
  const [valor, setValor] = useState("");

  const centavos = modo === "tudo" ? falta : paraCentavos(valor) ?? 0;
  const resto = falta - centavos;
  const confirmar = admin ? `Confirmar ${reais(centavos)}` : "Pedir aprovação";

  return (
    <>
      <button type="button" className="btn largo" onClick={() => setAberta(true)}>
        {admin ? "Receber pagamento" : "Pedir pagamento (recebido)"}
      </button>

      {aberta && (
        <div className="folha-fundo" onClick={() => setAberta(false)}>
          <div className="folha" role="dialog" aria-label="Receber pagamento" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "90dvh" }}>
            <div className="folha-topo" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <b style={{ fontSize: 17 }}>Receber pagamento</b>
              <button type="button" className="icone-btn" aria-label="Fechar" onClick={() => setAberta(false)}>
                <IcX />
              </button>
            </div>

            <FormAcao acao={receberPagamento} style={{ display: "flex", flexDirection: "column", gap: 14, padding: "14px 16px 18px", overflowY: "auto" }}>
              <input type="hidden" name="contaId" value={contaId} />
              <input type="hidden" name="modo" value={modo} />

              <div style={{ background: "var(--fundo)", borderRadius: 10, padding: "10px 12px", display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                <span className="dica" style={{ fontSize: 14 }}>Pedido nº {contaId} · {cliente}</span>
                <b style={{ color: "var(--vermelho)", whiteSpace: "nowrap" }}>Falta {reais(falta)}</b>
              </div>

              <div className="linha">
                {(["tudo", "parte"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="card"
                    aria-pressed={modo === m}
                    onClick={() => setModo(m)}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      border: modo === m ? "2px solid var(--azul)" : undefined,
                      background: modo === m ? "var(--azul-claro)" : undefined,
                    }}
                  >
                    <b style={{ color: modo === m ? "var(--azul)" : undefined }}>{m === "tudo" ? "Tudo" : "Parte"}</b>
                    <div className="dica">{m === "tudo" ? reais(falta) : "digitar valor"}</div>
                  </button>
                ))}
              </div>

              {modo === "parte" && (
                <div className="campo">
                  <label htmlFor="valor">Valor recebido</label>
                  <input
                    id="valor"
                    name="valor"
                    className="input"
                    inputMode="decimal"
                    placeholder="0,00"
                    autoComplete="off"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    required
                  />
                  {centavos > 0 && (
                    <span className="dica" style={{ fontSize: 13, color: resto < 0 ? "var(--vermelho)" : "var(--verde)" }}>
                      {resto < 0
                        ? `Passa do que falta (${reais(falta)}).`
                        : resto === 0
                          ? "Este pagamento quita a conta."
                          : <>Depois deste pagamento ainda vai faltar <b>{reais(resto)}</b></>}
                    </span>
                  )}
                </div>
              )}

              <div className="campo">
                <label htmlFor="pagoEm">Data do recebimento</label>
                <input id="pagoEm" name="pagoEm" type="date" className="input" defaultValue={hoje} max={hoje} required />
              </div>

              <BotaoEnviar className="btn largo">{confirmar}</BotaoEnviar>
              {!admin && <p className="dica" style={{ margin: 0 }}>Vai para o admin aprovar em Pendências.</p>}
            </FormAcao>
          </div>
        </div>
      )}
    </>
  );
}
