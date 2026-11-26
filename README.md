# Fatura Takip

Müşteri faturalarını kaydetme, e-fatura PDF'inden otomatik alan doldurma, listeleme ve Excel'e aktarma uygulaması.

- Ek paket gerektirmez (sadece Node.js).
- Veriler `data/faturalar.json`, PDF'ler `data/pdf/` klasöründe saklanır.
- `APP_SIFRE` ortam değişkeni verilirse uygulama şifreyle açılır.

## Çalıştırma

```
docker compose up -d
```

Uygulama 3010 portunda çalışır.
