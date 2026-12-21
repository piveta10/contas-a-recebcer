"use client";

import { useState } from "react";
import Link from "next/link";
import { encerrarSemKm } from "@/lib/acoes-veiculos";
import { BotaoEnviar } from "./FormAcao";

/** Dia em andamento (admin): finalizar digitando o km, ou encerrar sem km (com confirmação). */
export function EncerrarSemKm({ id, hrefFinalizar, pessoa }: { id: number; hrefFinalizar: string; pessoa: string }) {
  const [confirmar, setConfirmar] = useState(false);
  if (confirmar)
    return (
      <form action={encerrarSemKm} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input type="hidden" name="id" value={id} />
        <span style={{ fontSize: 14 }}>Encerrar o dia de {pessoa} sem km? O veículo fica livre e o km final vem do próximo início.</span>
        <div className="linha">
          <button type="button" className="btn sec peq" style={{ height: 44 }} onClick={() => setConfirmar(false)}>Não</button>
          <BotaoEnviar className="btn peq verde" style={{ height: 44 }}>Sim, encerrar</BotaoEnviar>
        </div>
      </form>
    );
  return (
    <div className="linha">
      <Link href={hrefFinalizar} className="btn sec peq" style={{ height: 44, color: "var(--verde)", borderColor: "var(--verde)" }}>Finalizar com km</Link>
      <button type="button" className="btn peq verde" style={{ height: 44 }} onClick={() => setConfirmar(true)}>Encerrar sem km</button>
    </div>
  );
}
