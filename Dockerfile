FROM node:22-alpine
WORKDIR /app
COPY server.js index.html ./
ENV PORT=3010
ENV SIFRE_ZORUNLU=1
EXPOSE 3010
CMD ["node", "server.js"]
