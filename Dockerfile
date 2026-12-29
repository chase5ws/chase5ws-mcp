FROM node:22-bookworm-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && useradd --create-home --uid 10001 --shell /bin/sh app
COPY . .
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0755 /usr/local/bin/docker-entrypoint.sh && chown app:app /app && chown -R app:app /app/skills

ENV NODE_ENV=production EASY_MCP_OUTPUT_DIR=/data/output \
    EASY_MCP_MEMORY_ROOT=/data/memory EASY_MCP_HOME=/data/easy-mcp
EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "src/web/server.js"]
