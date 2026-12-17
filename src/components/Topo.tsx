import Link from "next/link";
import type { ReactNode } from "react";
import type { Usuario } from "@/lib/auth";
import { IcVoltar } from "./Icones";
import { MenuLateral } from "./MenuLateral";

/** Cabeçalho: menu (☰) na tela inicial ou botão voltar nas demais. */
export function Topo({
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
  return (
    <header className="topo">
      {voltar ? (
        <Link href={voltar} className="icone-btn" aria-label="Voltar">
          <IcVoltar />
        </Link>
      ) : (
        <MenuLateral nome={usuario.nome} admin={usuario.papel === "admin"} />
      )}
      <h1 className={voltar ? undefined : "centro"}>{titulo}</h1>
      {direita ?? <span style={{ width: 44 }} />}
    </header>
  );
}
