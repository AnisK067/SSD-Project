# Debian-slim (glibc) so the native argon2 module uses its prebuilt binary
FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY services/auth/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/auth/src ./src
USER node
EXPOSE 4001
CMD ["node", "src/index.js"]
