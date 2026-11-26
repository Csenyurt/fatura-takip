FROM node:22-alpine
WORKDIR /app
# Her derlemede en güncel kod GitHub'dan alınır
ADD https://raw.githubusercontent.com/Csenyurt/fatura-takip/main/server.js ./server.js
ADD https://raw.githubusercontent.com/Csenyurt/fatura-takip/main/index.html ./index.html
ENV PORT=3010
ENV SIFRE_ZORUNLU=1
EXPOSE 3010
CMD ["node", "server.js"]
