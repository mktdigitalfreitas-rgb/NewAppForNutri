# API do NutriApp em contêiner.
#
# Para quê: a produção hoje é uma função de borda do Supabase, que é de graça e
# serve bem. Este arquivo é o plano B — qualquer lugar que rode contêiner
# (Fly.io, Render, Railway, uma VPS) passa a servir sem mudar uma linha de
# código. Também é o jeito mais curto de alguém rodar a API numa máquina onde
# não quer instalar Node.
#
#   docker build -t nutriapp-api api/
#   docker run --rm -p 3333:3333 --env-file api/.env nutriapp-api
#
# NÃO CONSTRUÍDO NESTA SESSÃO: o contêiner existe aqui, o daemon do Docker
# não ("dial unix /var/run/docker.sock: no such file or directory"). Então
# este arquivo foi escrito e revisado, e não exercitado. O primeiro
# `docker build` pode pedir ajuste; a parte mais provável de falhar é o
# `npm ci` se o package-lock.json estiver fora de sincronia.
#
# Com DATABASE_URL vazia a API sobe um Postgres embutido DENTRO do contêiner, e
# os dados somem junto com ele. Para guardar, aponte DATABASE_URL para um
# Postgres de verdade ou monte um volume em /app/.banco-local.

# ---------------------------------------------------------------------------
# 1. Construção: instala TUDO (inclusive devDependencies, que trazem o tsc) e
#    compila o TypeScript para dist/.
FROM node:22-slim AS construcao
WORKDIR /app

# package*.json antes do resto: enquanto as dependências não mudam, o Docker
# reaproveita esta camada e o build leva segundos em vez de minutos.
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ---------------------------------------------------------------------------
# 2. Execução: imagem limpa, só com o que roda.
FROM node:22-slim AS execucao
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
# `--omit=dev` deixa de fora tsc, vitest e tsx: menos de um terço do tamanho, e
# menos código de ferramenta exposto num servidor.
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=construcao /app/dist ./dist
# A tabela de alimentos é dado, não código: `npm run import:foods` lê daqui.
COPY data ./data

# node, não root. Um processo que não precisa de root não deve ter root — e a
# imagem oficial já traz o usuário `node` pronto.
USER node

ENV PORT=3333
EXPOSE 3333

# O /health é a mesma verificação que a hospedagem vai usar. Sem --fail o curl
# devolveria 0 numa resposta 500.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
