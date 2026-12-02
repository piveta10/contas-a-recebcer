"use client";

import { useEffect, useRef, useState } from "react";
import { paraCentavos, porcento, reais } from "@/lib/format";

/** Campos de valor de venda e custo, com o lucro por unidade calculado na hora (tela do admin). */
export function CamposPreco({ valorInicial = "", custoInicial = "" }: { valorInicial?: string; custoInicial?: string }) {
  const [valor, setValor] = useState(valorInicial);
  const [custo, setCusto] = useState(custoInicial);
  const ref = useRef<HTMLInputElement>(null);
  // quando o formulário é limpo após salvar, limpa também os campos controlados
  useEffect(() => {
    const form = ref.current?.form;
    const limpar = () => { setValor(valorInicial); setCusto(custoInicial); };
    form?.addEventListener("reset", limpar);
    return () => form?.removeEventListener("reset", limpar);
  }, [valorInicial, custoInicial]);
  const v = paraCentavos(valor);
  const c = custo.trim() ? paraCentavos(custo) : null;
  const lucro = v !== null && c !== null ? v - c : null;

  return (
    <>
      <div className="linha">
        <div className="campo">
          <label htmlFor="valor" className="dica">Valor de venda (R$)</label>
          <input ref={ref} id="valor" name="valor" className="input peq" inputMode="decimal" placeholder="0,00" style={{ textAlign: "right" }}
            value={valor} onChange={(e) => setValor(e.target.value)} required />
        </div>
        <div className="campo">
          <label htmlFor="custo" className="dica" style={{ color: "#93370d", fontWeight: 600 }}>Custo (R$) · só admin</label>
          <input id="custo" name="custo" className="input peq" inputMode="decimal" placeholder="opcional"
            style={{ textAlign: "right", borderColor: "#f79009", background: "var(--laranja-claro)" }}
            value={custo} onChange={(e) => setCusto(e.target.value)} />
        </div>
      </div>
      {lucro !== null && v ? (
        <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderRadius: 10, fontSize: 14,
          background: lucro < 0 ? "var(--vermelho-claro)" : "var(--verde-claro)", color: lucro < 0 ? "var(--vermelho)" : "var(--verde)" }}>
          <span>Lucro por unidade</span>
          <b>{reais(lucro)} · {porcento(lucro / v)}</b>
        </div>
      ) : (
        <p className="dica" style={{ margin: 0 }}>Sem custo, a tinta fica fora do cálculo de lucro.</p>
      )}
    </>
  );
}
