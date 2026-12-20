FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY services/job/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/job/src ./src
USER node
EXPOSE 4003
CMD ["node", "src/index.js"]
