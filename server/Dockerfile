FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps
COPY --chown=node:node . .
RUN mkdir -p /app/models-cache && chown node:node /app/models-cache
USER node
EXPOSE 5000
CMD ["npm", "start"]
