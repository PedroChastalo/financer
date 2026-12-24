# Financer

Aplicação pessoal para organizar contas, cartões, receitas e despesas. O painel reúne saldo e movimentações por mês. É possível registrar lançamentos manualmente, importar extratos e sincronizar contas via Open Finance com a Pluggy.

**Next.js · TypeScript · Prisma · PostgreSQL · Better Auth · Vitest**

## Como uma compra chega ao painel

Uma compra de R$ 80 no cartão aumenta a fatura. Na integração com a Pluggy, ela pode chegar como `CREDIT`. Aplicar a mesma regra de uma conta corrente transformaria a despesa em receita.

1. O [mapeamento](src/lib/pluggy/map.ts) considera o tipo de conta antes de decidir se o lançamento é uma entrada ou uma saída.
2. A [sincronização](src/lib/pluggy/sync.ts) consulta as transações já importadas, filtra duplicatas e grava as novas em lote. Quando a classificação por IA não retorna uma categoria, usa a categoria do provedor ou as regras locais.
3. O [cálculo de saldo](src/lib/balance.ts) trata a fatura separadamente para que a compra no cartão não reduza imediatamente o saldo da conta corrente.

## Rodar localmente

Use Node.js, pnpm e Docker Compose. Na raiz do projeto, crie o arquivo de configuração a partir do [exemplo](.env.example).

```sh
pnpm install
cp .env.example .env
```

Defina um valor local exclusivo para `BETTER_AUTH_SECRET`. Confira se `DATABASE_URL` usa o banco e as credenciais locais de `POSTGRES_*` com a porta **5433** do [Compose](docker-compose.yml). Mantenha as credenciais no arquivo local. Use dados fictícios para explorar a aplicação.

```sh
docker compose up -d postgres
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm dev
```

Abra [localhost:3000](http://localhost:3000). Para testar Open Finance, configure as credenciais de sandbox da Pluggy. Os webhooks e a categorização com Gemini usam configurações próprias em `.env.example`.

## Verificar o comportamento

Execute `pnpm test` para rodar a suíte Vitest. Comece pelos [testes de saldo](src/lib/balance.test.ts) e [valores monetários](src/lib/money.test.ts). A suíte também cobre datas e limitação de requisições.

Para conferir a integração em sandbox, sincronize a mesma conta duas vezes e compare a quantidade de lançamentos. Depois confira se uma compra no cartão aparece como despesa e se o saldo da conta corrente permanece inalterado até o pagamento da fatura.
