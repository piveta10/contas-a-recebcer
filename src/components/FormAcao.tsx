"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Estado } from "@/lib/actions";

/** Formulário que chama uma ação do servidor e mostra erro/sucesso. */
export function FormAcao({
  acao,
  children,
  className,
  style,
}: {
  acao: (e: Estado, fd: FormData) => Promise<Estado>;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [estado, formAction] = useActionState(acao, undefined);
  return (
    <form action={formAction} className={className} style={style}>
      {children}
      {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado?.ok && <p className="ok" role="status">{estado.ok}</p>}
    </form>
  );
}

/** Botão de envio que se desabilita enquanto salva (evita clique duplo). */
export function BotaoEnviar({
  children,
  className = "btn",
  name,
  value,
  style,
}: {
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  style?: React.CSSProperties;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value} style={style}>
      {pending ? "Aguarde..." : children}
    </button>
  );
}
