FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY services/user/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/user/src ./src
USER node
EXPOSE 4002
CMD ["node", "src/index.js"]
