"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { criarCliente, salvarConta } from "@/lib/actions";
import { centavosParaTexto, dataBR, paraCentavos, reais, somarDias } from "@/lib/format";
import { BotaoEnviar } from "./FormAcao";
import { IcX } from "./Icones";

type Cliente = { id: number; nome: string };
type Tinta = { id: number; codigo: string; nome: string; valorCentavos: number };
type Item = { chave: number; codigo: string; qtd: string; valor: string };

let seq = 1;
const novoItem = (codigo = "", valor = "", qtd = "1"): Item => ({ chave: seq++, codigo, qtd, valor });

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
  inicial?: {
    contaId: number;
    cliente: Cliente;
    vencimento: string;
    observacao: string | null;
    itens: { codigo: string; quantidade: number; valorCentavos: number }[];
  };
  /** true quando é operador editando: vira pedido para o admin */
  pedido?: boolean;
}) {
  const [estado, formAction] = useActionState(salvarConta, undefined);
  const [listaCli, setListaCli] = useState(clientes);
  const [cliente, setCliente] = useState<Cliente | null>(inicial?.cliente ?? null);
  const [busca, setBusca] = useState("");
  const [listaCliAberta, setListaCliAberta] = useState(false);
  const [erroCli, setErroCli] = useState("");
  const [criando, iniciar] = useTransition();
  // abre com o dia de hoje e nenhum prazo marcado; sem escolha, vence no dia em que foi tirado
  const [venc, setVenc] = useState(inicial?.vencimento ?? hoje);
  const [escolhendo, setEscolhendo] = useState<number | null>(null); // item com a lista de tintas aberta
  const [filtro, setFiltro] = useState("");
  const [itens, setItens] = useState<Item[]>(
    inicial ? inicial.itens.map((i) => novoItem(i.codigo, centavosParaTexto(i.valorCentavos), String(i.quantidade))) : [novoItem()],
  );

  const porCodigo = useMemo(() => new Map(tintas.map((t) => [t.codigo.toLowerCase(), t])), [tintas]);
  const acha = (cod: string) => porCodigo.get(cod.trim().toLowerCase());

  const sugestoes = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return listaCli; // campo vazio: mostra todos os cadastrados
    return listaCli.filter((c) => c.nome.toLowerCase().includes(t));
  }, [busca, listaCli]);
  const existeExato = listaCli.some((c) => c.nome.toLowerCase() === busca.trim().toLowerCase());

  const qtdNum = (q: string) => {
    const n = Number(q);
    return Number.isInteger(n) && n > 0 ? n : 0;
  };
  const subtotal = (i: Item) => qtdNum(i.qtd) * (paraCentavos(i.valor) ?? 0);
  const total = itens.reduce((s, i) => s + subtotal(i), 0);
  const itensJson = JSON.stringify(
    itens.map((i) => ({ tintaId: acha(i.codigo)?.id ?? 0, qtd: i.qtd, valor: i.valor })).filter((i) => i.tintaId),
  );
  const mudar = (chave: number, campo: "qtd" | "valor", v: string) =>
    setItens((l) => l.map((x) => (x.chave === chave ? { ...x, [campo]: v } : x)));
  const somarQtd = (chave: number, delta: number) =>
    setItens((l) =>
      l.map((x) => (x.chave === chave ? { ...x, qtd: String(Math.min(9999, Math.max(1, (Number(x.qtd) || 0) + delta))) } : x)),
    );

  const tintasFiltradas = useMemo(() => {
    const f = filtro.trim().toLowerCase();
    if (!f) return tintas;
    return tintas.filter((t) => t.codigo.toLowerCase().includes(f) || t.nome.toLowerCase().includes(f));
  }, [filtro, tintas]);

  function escolherTinta(t: Tinta) {
    if (escolhendo !== null) mudarCodigo(escolhendo, t.codigo);
    setEscolhendo(null);
    setFiltro("");
  }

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
                onChange={(e) => { setBusca(e.target.value); setListaCliAberta(true); }}
                onFocus={() => setListaCliAberta(true)}
                onBlur={() => setTimeout(() => setListaCliAberta(false), 200)}
                autoComplete="off"
              />
              {listaCliAberta && (sugestoes.length > 0 || (busca.trim().length >= 2 && !existeExato)) && (
                <div className="sugestoes">
                  {sugestoes.map((c) => (
                    <button type="button" key={c.id} onClick={() => { setCliente(c); setBusca(""); setListaCliAberta(false); }}>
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
          {itens.map((i, idx) => {
            const t = acha(i.codigo);
            const n = idx + 1;
            return (
              <div className="item-bloco" key={i.chave}>
                <div className="item-linha1">
                  <button
                    type="button"
                    className={`escolher-tinta${t ? " escolhida" : ""}`}
                    aria-label={`Escolher tinta ${n}`}
                    onClick={() => { setFiltro(""); setEscolhendo(i.chave); }}
                  >
                    {t ? (
                      <><b>{t.codigo}</b><span>{t.nome}</span></>
                    ) : (
                      <span className="dica" style={{ fontSize: 14 }}>Toque para escolher a tinta ▾</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="icone-btn"
                    style={{ width: 36, height: 36 }}
                    aria-label={`Remover tinta ${n}`}
                    onClick={() => setItens((l) => (l.length > 1 ? l.filter((x) => x.chave !== i.chave) : [novoItem()]))}
                  >
                    <IcX size={18} />
                  </button>
                </div>
                <div className="item-linha2">
                  <div>
                    <label htmlFor={`qtd-${i.chave}`}>Qtd</label>
                    <div className="stepper">
                      <button type="button" aria-label="Diminuir quantidade" disabled={!t || qtdNum(i.qtd) <= 1} onClick={() => somarQtd(i.chave, -1)}>−</button>
                      <input
                        id={`qtd-${i.chave}`}
                        inputMode="numeric"
                        value={i.qtd}
                        disabled={!t}
                        onChange={(e) => mudar(i.chave, "qtd", e.target.value.replace(/\D/g, ""))}
                        onBlur={() => { if (!qtdNum(i.qtd)) mudar(i.chave, "qtd", "1"); }}
                      />
                      <button type="button" aria-label="Aumentar quantidade" disabled={!t} onClick={() => somarQtd(i.chave, 1)}>+</button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor={`val-${i.chave}`}>Valor unit. (R$)</label>
                    <input
                      id={`val-${i.chave}`}
                      className="input"
                      style={{ height: 46, textAlign: "right" }}
                      inputMode="decimal"
                      value={i.valor}
                      disabled={!t}
                      onChange={(e) => mudar(i.chave, "valor", e.target.value)}
                    />
                  </div>
                  <div className="subtotal">
                    <span className="dica" style={{ fontWeight: 400 }}>Subtotal</span>
                    {reais(subtotal(i))}
                  </div>
                </div>
              </div>
            );
          })}
          <p className="dica" style={{ margin: 0 }}>Escolha a tinta: nome e valor aparecem sozinhos (quantidade e valor podem ser ajustados).</p>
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
          <span className="dica" style={venc === hoje ? { color: "var(--laranja)", fontWeight: 600 } : undefined}>
            {venc === hoje ? `Vence hoje (${dataBR(venc)})` : `Vence em ${dataBR(venc)}`}
          </span>
        </div>

        {/* Observação */}
        <div className="campo">
          <label htmlFor="obs">Observação (opcional)</label>
          <input id="obs" name="observacao" className="input" maxLength={300} defaultValue={inicial?.observacao ?? ""} placeholder="Ex.: entregar na obra" />
        </div>

        {estado?.erro && <p className="erro" role="alert">{estado.erro}</p>}
      </div>

      <footer className="rodape">
        <div style={{ flex: 1 }}>
          <div className="dica">Total</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{reais(total)}</div>
        </div>
        <BotaoEnviar>{pedido ? "Enviar pedido" : inicial ? "Salvar" : "Finalizar pedido"}</BotaoEnviar>
      </footer>
      {escolhendo !== null && (
        <div className="folha-fundo" onClick={() => setEscolhendo(null)}>
          <div className="folha" role="dialog" aria-label="Escolher tinta" onClick={(e) => e.stopPropagation()}>
            <div className="folha-topo">
              <input
                className="input"
                type="search"
                placeholder="Filtrar por código ou nome"
                aria-label="Filtrar tintas"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
              />
              <button type="button" className="icone-btn" aria-label="Fechar" onClick={() => setEscolhendo(null)}>
                <IcX />
              </button>
            </div>
            <div className="folha-lista">
              {tintasFiltradas.map((t) => (
                <button type="button" key={t.id} onClick={() => escolherTinta(t)}>
                  <b>{t.codigo}</b>
                  <span>{t.nome}</span>
                  <span className="preco">{reais(t.valorCentavos)}</span>
                </button>
              ))}
              {tintasFiltradas.length === 0 && <div className="vazio">Nenhuma tinta encontrada.</div>}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
