"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { criarCliente, salvarConta } from "@/lib/actions";
import { centavosParaTexto, dataBR, paraCentavos, reais, somarDias } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";
import { IcX } from "./Icones";

type Cliente = { id: number; nome: string };
type Tinta = { id: number; codigo: string; nome: string; valorCentavos: number };
type Item = { chave: number; codigo: string; valor: string };

let seq = 1;
const novoItem = (codigo = "", valor = ""): Item => ({ chave: seq++, codigo, valor });

export function ContaForm({
  clientes,
  tintas,
  hoje,
  inicial,
  pedido,
}: {
  clientes: Cliente[];
  tintas: Tinta[];
  hoje: string;
  inicial?: { contaId: number; cliente: Cliente; vencimento: string; itens: { codigo: string; valorCentavos: number }[] };
  /** true quando é operador editando: vira pedido para o admin */
  pedido?: boolean;
}) {
  const [estado, formAction] = useActionState(salvarConta, undefined);
  const [listaCli, setListaCli] = useState(clientes);
  const [cliente, setCliente] = useState<Cliente | null>(inicial?.cliente ?? null);
  const [busca, setBusca] = useState("");
  const [erroCli, setErroCli] = useState("");
  const [criando, iniciar] = useTransition();
  const [venc, setVenc] = useState(inicial?.vencimento ?? somarDias(hoje, 30));
  const [itens, setItens] = useState<Item[]>(
    inicial ? inicial.itens.map((i) => novoItem(i.codigo, centavosParaTexto(i.valorCentavos))) : [novoItem()],
  );

  const porCodigo = useMemo(() => new Map(tintas.map((t) => [t.codigo.toLowerCase(), t])), [tintas]);
  const acha = (cod: string) => porCodigo.get(cod.trim().toLowerCase());

  const sugestoes = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return [];
    return listaCli.filter((c) => c.nome.toLowerCase().includes(t)).slice(0, 6);
  }, [busca, listaCli]);
  const existeExato = listaCli.some((c) => c.nome.toLowerCase() === busca.trim().toLowerCase());

  const total = itens.reduce((s, i) => s + (paraCentavos(i.valor) ?? 0), 0);
  const itensJson = JSON.stringify(
    itens.map((i) => ({ tintaId: acha(i.codigo)?.id ?? 0, valor: i.valor })).filter((i) => i.tintaId),
  );

  function mudarCodigo(chave: number, codigo: string) {
    setItens((lista) =>
      lista.map((i) => {
        if (i.chave !== chave) return i;
        const t = acha(codigo);
        const antes = acha(i.codigo);
        return { ...i, codigo, valor: t && t !== antes ? centavosParaTexto(t.valorCentavos) : t ? i.valor : "" };
      }),
    );
  }

  function cadastrarNovo() {
    setErroCli("");
    iniciar(async () => {
      const r = await criarCliente(busca);
      if ("erro" in r) return setErroCli(r.erro);
      setListaCli((l) => [...l, r].sort((a, b) => a.nome.localeCompare(b.nome)));
      setCliente(r);
      setBusca("");
    });
  }

  return (
    <form action={formAction} style={{ display: "contents" }}>
      <input type="hidden" name="contaId" value={inicial?.contaId ?? ""} />
      <input type="hidden" name="clienteId" value={cliente?.id ?? ""} />
      <input type="hidden" name="itens" value={itensJson} />

      <div className="conteudo">
        {pedido && (
          <div className="aviso info">A alteração será enviada como pedido. A conta só muda depois que o admin aprovar.</div>
        )}

        {/* Cliente */}
        <div className="campo">
          <label htmlFor="cliente">Cliente</label>
          {cliente ? (
            <div className="input" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--azul-claro)", borderColor: "var(--azul)" }}>
              <b>{cliente.nome}</b>
              <button type="button" className="icone-btn" aria-label="Trocar cliente" onClick={() => setCliente(null)} style={{ width: 36, height: 36 }}>
                <IcX size={18} />
              </button>
            </div>
          ) : (
            <>
              <input
                id="cliente"
                className="input"
                placeholder="Digite o nome para buscar"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoComplete="off"
                autoFocus={!inicial}
              />
              {(sugestoes.length > 0 || (busca.trim().length >= 2 && !existeExato)) && (
                <div className="sugestoes">
                  {sugestoes.map((c) => (
                    <button type="button" key={c.id} onClick={() => { setCliente(c); setBusca(""); }}>
                      {c.nome}
                    </button>
                  ))}
                  {busca.trim().length >= 2 && !existeExato && (
                    <button type="button" onClick={cadastrarNovo} disabled={criando} style={{ color: "var(--azul)", fontWeight: 600 }}>
                      {criando ? "Cadastrando..." : `+ Cadastrar "${busca.trim()}"`}
                    </button>
                  )}
                </div>
              )}
              {erroCli && <p className="erro">{erroCli}</p>}
            </>
          )}
        </div>

        {/* Tintas */}
        <div className="campo">
          <span className="rotulo">Tintas</span>
          <div className="item-form dica" style={{ fontSize: 11 }}>
            <span>Código</span><span>Tinta</span><span>Valor (R$)</span><span />
          </div>
          <datalist id="lista-tintas">
            {tintas.map((t) => (
              <option key={t.id} value={t.codigo}>{t.nome}</option>
            ))}
          </datalist>
          {itens.map((i, idx) => {
            const t = acha(i.codigo);
            return (
              <div className="item-form" key={i.chave}>
                <input
                  className="input"
                  style={{ height: 46, fontWeight: 600 }}
                  aria-label={`Código da tinta ${idx + 1}`}
                  list="lista-tintas"
                  inputMode="text"
                  value={i.codigo}
                  onChange={(e) => mudarCodigo(i.chave, e.target.value)}
                />
                <div className={`nome-tinta${i.codigo && !t ? " erro-cod" : ""}`}>
                  {t ? t.nome : i.codigo ? "Código não encontrado" : "—"}
                </div>
                <input
                  className="input"
                  style={{ height: 46, textAlign: "right" }}
                  aria-label={`Valor da tinta ${idx + 1}`}
                  inputMode="decimal"
                  value={i.valor}
                  disabled={!t}
                  onChange={(e) => setItens((l) => l.map((x) => (x.chave === i.chave ? { ...x, valor: e.target.value } : x)))}
                />
                <button
                  type="button"
                  className="icone-btn"
                  style={{ width: 36, height: 36 }}
                  aria-label={`Remover tinta ${idx + 1}`}
                  onClick={() => setItens((l) => (l.length > 1 ? l.filter((x) => x.chave !== i.chave) : [novoItem()]))}
                >
                  <IcX size={18} />
                </button>
              </div>
            );
          })}
          <p className="dica" style={{ margin: 0 }}>Digite o código: nome e valor aparecem sozinhos (o valor pode ser ajustado).</p>
          <button type="button" className="btn tracejado" onClick={() => setItens((l) => [...l, novoItem()])}>
            + Adicionar outra tinta
          </button>
        </div>

        {/* Vencimento */}
        <div className="campo">
          <label htmlFor="venc">Vencimento</label>
          <input id="venc" name="vencimento" type="date" className="input" value={venc} onChange={(e) => setVenc(e.target.value)} required />
          <div className="chips">
            {[7, 15, 30].map((d) => {
              const alvo = somarDias(hoje, d);
              return (
                <button type="button" key={d} className={`chip${venc === alvo ? " ativo" : ""}`} onClick={() => setVenc(alvo)}>
                  {d} dias
                </button>
              );
            })}
          </div>
          <span className="dica">Vence em {dataBR(venc)}</span>
        </div>

        {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      </div>

      <footer className="rodape">
        <div style={{ flex: 1 }}>
          <div className="dica">Total</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{reais(total)}</div>
        </div>
        <BotaoEnviar>{pedido ? "Enviar pedido" : "Salvar"}</BotaoEnviar>
      </footer>
    </form>
  );
}
