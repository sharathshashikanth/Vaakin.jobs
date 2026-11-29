# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_DAILY_LIMIT_ENABLED=false
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_DAILY_LIMIT_ENABLED=$NEXT_PUBLIC_DAILY_LIMIT_ENABLED
RUN npm run build

# ---------- run ----------
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# UI text files are read at run time, so they can be edited without rebuilding the code
COPY --from=build /app/locales ./locales
COPY --from=build /app/config ./config
USER app
EXPOSE 3000
CMD ["node", "server.js"]
