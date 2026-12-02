"use client";

import Link from "next/link";
import { useState } from "react";
import { sair } from "@/lib/actions";
import {
  IcCasa, IcCheck, IcCifrao, IcChave, IcDoc, IcDownload, IcLista, IcMenu, IcPessoa, IcPessoas, IcRelogio, IcSair,
} from "./Icones";

export function MenuLateral({ nome, admin, pendencias }: { nome: string; admin: boolean; pendencias: number }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);

  return (
    <>
      <button className="icone-btn" aria-label="Abrir menu" onClick={() => setAberto(true)} style={{ position: "relative" }}>
        <IcMenu size={24} />
        {admin && pendencias > 0 && (
          <span aria-hidden style={{ position: "absolute", top: 8, right: 8, width: 9, height: 9, borderRadius: 5, background: "var(--vermelho)" }} />
        )}
      </button>
      {aberto && (
        <div className="menu-fundo" onClick={fechar}>
          <nav className="menu" aria-label="Menu principal" onClick={(e) => e.stopPropagation()}>
            <div className="cab">
              <div style={{ fontSize: 20, fontWeight: 700 }}>Fiado</div>
              <div className="dica">Controle de contas a receber</div>
            </div>
            <Link href="/" onClick={fechar}><IcCasa size={20} />Início</Link>
            <Link href="/clientes" onClick={fechar}><IcPessoa size={20} />Clientes</Link>
            <Link href="/relatorio" onClick={fechar}><IcDoc size={20} />Relatórios / Pesquisar</Link>
            <Link href="/relatorio?status=paga" onClick={fechar}><IcCheck size={20} />Contas pagas</Link>
            {admin && (
              <>
                <div className="secao">ADMIN</div>
                <Link href="/pendencias" onClick={fechar}>
                  <IcRelogio size={20} />Pendências
                  {pendencias > 0 && <span className="badge">{pendencias}</span>}
                </Link>
                <Link href="/lucro" onClick={fechar}><IcCifrao size={20} />Lucro</Link>
                <Link href="/tintas" onClick={fechar}><IcLista size={20} />Tintas (valor e custo)</Link>
                <Link href="/usuarios" onClick={fechar}><IcPessoas size={20} />Usuários</Link>
                <a href="/api/backup"><IcDownload size={20} />Backup (baixar dados)</a>
              </>
            )}
            <div className="secao">CONTA</div>
            <Link href="/senha" onClick={fechar}><IcChave size={20} />Trocar minha senha</Link>
            <form action={sair}>
              <button className="link" type="submit"><IcSair size={20} />Sair</button>
            </form>
            <div className="usuario">Conectado: <b>{nome}</b> ({admin ? "admin" : "operador"})</div>
          </nav>
        </div>
      )}
    </>
  );
}
