# The game server's image. Built by deploy/release.sh on the server itself (arm64) from a small context:
#   server/     this folder without node_modules and dist
#   resources/  balance.json and PvP/ from Assets/Resources, the game's own data
FROM node:24-alpine AS build
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY server/tsconfig.json server/tsconfig.build.json ./
COPY server/src src
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production GAME_RESOURCES=/app/resources PORT=3000
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY server/package.json ./
COPY server/drizzle drizzle
COPY resources resources
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
