"use client";

import { useState } from "react";

const TIPOS = [
  { v: "motorista", nome: "Motorista", ve: "só vê a tela de iniciar, abastecer, custo extra e finalizar." },
  { v: "operador", nome: "Operador", ve: "vê as contas, tira pedido e cadastra cliente. Receber, editar e excluir dependem da sua aprovação." },
  { v: "admin", nome: "Admin", ve: "vê e faz tudo, inclusive custo, lucro e usuários." },
];

/** Escolha do tipo de usuário, com a explicação do que cada um vê. */
export function TipoAcesso() {
  const [tipo, setTipo] = useState("operador");
  const t = TIPOS.find((x) => x.v === tipo)!;
  return (
    <>
      <div className="chips" role="radiogroup" aria-label="Tipo de acesso">
        {TIPOS.map((x) => (
          <label key={x.v} className={`chip opcao${x.v === tipo ? " ativo" : ""}`}>
            <input type="radio" name="papel" value={x.v} checked={x.v === tipo} onChange={() => setTipo(x.v)} />{x.nome}
          </label>
        ))}
      </div>
      <div className="aviso info" aria-live="polite"><span><b>{t.nome}:</b> {t.ve}</span></div>
    </>
  );
}
