FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY gateway/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY gateway/src ./src
USER node
EXPOSE 8443
CMD ["node", "src/index.js"]
