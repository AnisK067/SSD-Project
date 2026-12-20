FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY services/audit/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/audit/src ./src
USER node
EXPOSE 4006
CMD ["node", "src/index.js"]
