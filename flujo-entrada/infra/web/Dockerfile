# Imagen del front web (app/ del equipo de la app): Expo exporta la version web a ficheros
# estaticos y nginx los sirve. La construye web-up.sh con el codigo de app/ como contexto:
#
#   docker build -f flujo-entrada/infra/web/Dockerfile -t pti/web:dev <dir-de-app>
#
# Fase 1: Node genera dist/. Fase 2: solo nginx + dist/ (la imagen final no lleva Node).

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# app.json trae web.output "server", que necesita un servidor Node. La app no tiene rutas
# de servidor (+api), asi que se exporta como SPA ("single": un index.html para todas las
# rutas) y la sirve nginx. Se cambia solo dentro de la imagen; app/ no se toca.
RUN node -e 'const f="app.json",c=require("./"+f);c.expo.web.output="single";require("fs").writeFileSync(f,JSON.stringify(c,null,2))' \
 && npx expo export --platform web --output-dir dist

FROM nginx:1.29-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# La config va en un ConfigMap (web.yaml), montada encima de la por defecto.
EXPOSE 80
