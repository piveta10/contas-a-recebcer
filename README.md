# Fiado – Tintas

App web simples para controlar vendas no fiado (contas a receber).
Feito em **Next.js** + **Neon (Postgres)**, publicado na **Vercel**.

## Acessos

| | Admin | Operador |
|---|---|---|
| Ver contas, relatórios, PDF | ✅ | ✅ |
| Lançar conta / cadastrar cliente | ✅ | ✅ |
| Dar baixa, editar, excluir conta | ✅ direto | ⏳ vira pedido para o admin aprovar |
| Cadastrar tintas, usuários, backup | ✅ | ❌ |

Primeiro acesso: **usuário `admin` / senha `admin`**. O app obriga a trocar a senha logo em seguida.

---

## Passo a passo para colocar no ar

### 1. Banco de dados (Neon)
1. Entre em https://console.neon.tech e crie um projeto (região **São Paulo / sa-east-1**).
2. Abra **SQL Editor**, cole todo o conteúdo do arquivo `db/schema.sql` e clique em **Run**.
   Depois faça o mesmo com `db/tintas.sql` (cadastra as 43 tintas da planilha).
3. Clique em **Connect** e copie a *connection string* (pode deixar "Connection pooling" ligado). Ela começa com `postgresql://...`.

### 2. GitHub
1. Crie um repositório **privado** no GitHub (ex.: `fiado-tintas`).
2. Envie esta pasta para ele (pelo GitHub Desktop: *Add existing repository* → *Publish*).
   O arquivo `.gitignore` já impede que senhas (`.env`) e a pasta `node_modules` subam.

### 3. Vercel
1. Em https://vercel.com → **Add New › Project** → importe o repositório.
2. Em **Environment Variables**, cadastre:
   - `DATABASE_URL` = a connection string do Neon
   - `AUTH_SECRET` = um texto aleatório com 32+ caracteres (gere em https://generate-secret.vercel.app/32)
3. Clique em **Deploy**. Pronto: abra o endereço gerado e entre com `admin` / `admin`.

> Dica: no celular, abra o site e use **"Adicionar à tela inicial"** para ele ficar com cara de aplicativo.

### Rodar no computador (opcional)
```bash
npm install
cp .env.example .env.local   # e preencha as duas variáveis
npm run dev                   # abre em http://localhost:3000
```

---

## Esqueci a senha do admin
Outro admin pode redefinir em **Menu › Usuários**. Se não houver outro admin:
```bash
npm run hash -- NovaSenha123
```
Copie o comando `UPDATE ...` que aparecer e rode no **SQL Editor** do Neon.

## Organização do código
```
db/schema.sql            estrutura do banco (rodar 1x no Neon)
src/db/                  conexão e tabelas (Drizzle ORM)
src/lib/auth.ts          login, sessão e permissões
src/lib/actions.ts       todas as ações (salvar, baixar, aprovar...) — checam permissão no servidor
src/lib/consultas.ts     consultas ao banco
src/app/                 telas (uma pasta por tela)
src/components/          peças reutilizáveis (menu, formulário de conta, PDF)
```

## Regras importantes
- Valores guardados em **centavos** (sem erro de arredondamento).
- Cada item da conta guarda uma **cópia** do código/nome/valor do dia da venda: mudar o preço da tinta não altera contas antigas.
- "Excluir" **não apaga** do banco: a conta fica marcada como excluída (aparece no relatório em *Excluídas*).
- Cada conta só pode ter **um pedido pendente** por vez.
- Usuário desativado perde o acesso na hora.
