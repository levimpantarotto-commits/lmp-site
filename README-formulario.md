# Formulário de contato do site (levimp.com.br)

O formulário fica no bloco final da página inicial ("Prefere deixar o contato?").
Os botões de WhatsApp continuam iguais; o formulário é uma alternativa.

## Como funciona

- A página envia para `/api/contato` (uma função da Vercel, arquivo `api/contato.ts`).
- A função confere os dados, barra robô e excesso de envios, e grava numa tabela
  `contatos` de um banco Postgres usando o Prisma.
- Cada contato chega com: nome, empresa, WhatsApp, mensagem (opcional), a página,
  o site de onde a pessoa veio e os `utm_*` da campanha.
- Contra robô: campo-isca escondido, tempo mínimo de preenchimento e só aceita
  envio vindo do próprio site.
- Limite: até 3 envios por endereço em 10 minutos e 8 por dia. O mesmo WhatsApp
  mais de 2 vezes no mesmo dia não duplica.
- Nenhuma senha ou endereço de banco fica no código. A função lê `DATABASE_URL`
  das configurações da Vercel.

## O que o Levi precisa fazer (uma vez)

1. **Criar o banco.** Entrar em console.prisma.io com a sua conta, criar um
   projeto e escolher **Prisma Postgres** (plano grátis, sem cartão).
2. **Copiar o endereço de conexão** que começa com `postgres://` (é a senha do
   banco: não cole em WhatsApp, e-mail nem arquivo).
3. **Colocar na Vercel.** No projeto do site: Settings → Environment Variables →
   nome `DATABASE_URL`, valor = o endereço copiado, marcar Production e Preview.
   (Alternativa: em Vercel → Storage/Marketplace, conectar o Prisma Postgres ao
   projeto, que cria essa variável sozinho.)
4. **Criar a tabela no banco.** No terminal, dentro da pasta do site:

   ```powershell
   $env:DATABASE_URL = "cole-aqui-o-endereco"; npx prisma migrate deploy; Remove-Item Env:DATABASE_URL
   ```

5. **Publicar.** Primeiro num branch de teste (a Vercel gera um link de Preview),
   enviar um contato de teste por ele e só então levar para a `main`.

Se o projeto na Vercel não se chamar `lmp-site`, o link de Preview pode ser
recusado como "origem não permitida": ajustar a regra em `api/_contato-regras.ts`
(função `origemPermitida`).

## Ver os contatos

- No console.prisma.io, aba **Studio** do banco, tabela `contatos`.
- Ou no terminal: `npx prisma studio` (com o `DATABASE_URL` definido como no passo 4).

## Testar no computador (sem tocar em produção)

```powershell
npm install
npx prisma dev --name lmp-teste --detach      # banco Postgres local de teste
$env:DATABASE_URL = "postgres://postgres:postgres@localhost:51214/template1?sslmode=disable"
npx prisma migrate deploy
npm run dev                                   # abre em http://localhost:4321
npm run test:contato                          # testes das regras
```

O endereço acima é de um banco local que só existe no seu computador.
