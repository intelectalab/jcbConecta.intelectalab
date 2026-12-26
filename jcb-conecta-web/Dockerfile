FROM node:22-alpine AS compilar
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# La dirección de la API queda fija al compilar.
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api
ARG NEXT_PUBLIC_APP_NAME="JCB CONECTA"
ARG NEXT_PUBLIC_CONTROLES_DISENO=false
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME NEXT_PUBLIC_CONTROLES_DISENO=$NEXT_PUBLIC_CONTROLES_DISENO NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3010 HOSTNAME=0.0.0.0
COPY --from=compilar /app/.next/standalone ./
COPY --from=compilar /app/.next/static ./.next/static
COPY --from=compilar /app/public ./public
USER node
EXPOSE 3010
CMD ["node", "server.js"]
