FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY services/application/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/application/src ./src
USER node
EXPOSE 4004
CMD ["node", "src/index.js"]
