import Link from "next/link";
import type { ReactNode } from "react";
import type { Usuario } from "@/lib/auth";
import { contarPendencias } from "@/lib/consultas";
import { IcVoltar } from "./Icones";
import { MenuLateral } from "./MenuLateral";

/** Cabeçalho: menu (☰) na tela inicial ou botão voltar nas demais. */
export async function Topo({
  titulo,
  usuario,
  voltar,
  direita,
}: {
  titulo: string;
  usuario: Usuario;
  voltar?: string;
  direita?: ReactNode;
}) {
  const pend = usuario.papel === "admin" ? await contarPendencias() : 0;
  return (
    <header className="topo">
      {voltar ? (
        <Link href={voltar} className="icone-btn" aria-label="Voltar">
          <IcVoltar />
        </Link>
      ) : (
        <MenuLateral nome={usuario.nome} admin={usuario.papel === "admin"} pendencias={pend} />
      )}
      <h1 className={voltar ? undefined : "centro"}>{titulo}</h1>
      {direita ?? <span style={{ width: 44 }} />}
    </header>
  );
}
