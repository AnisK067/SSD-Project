FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY services/resume/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY shared ./shared
COPY services/resume/src ./src
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4005
CMD ["node", "src/index.js"]
