// Fatura Takip - basit sunucu (ek paket gerektirmez)
// Çalıştırma: node server.js   → http://localhost:3010
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3010;
const VERI_KLASORU = path.join(__dirname, 'data');
const VERI_DOSYASI = path.join(VERI_KLASORU, 'faturalar.json');

if (!fs.existsSync(VERI_KLASORU)) fs.mkdirSync(VERI_KLASORU, { recursive: true });
if (!fs.existsSync(VERI_DOSYASI)) fs.writeFileSync(VERI_DOSYASI, '[]');

const oku = () => JSON.parse(fs.readFileSync(VERI_DOSYASI, 'utf8'));
const yaz = (veri) => {
  const gecici = VERI_DOSYASI + '.tmp';
  fs.writeFileSync(gecici, JSON.stringify(veri, null, 2));
  fs.renameSync(gecici, VERI_DOSYASI); // yarım yazılmış dosya oluşmasın
};

const json = (res, kod, veri) => {
  res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(veri));
};

const PDF_KLASORU = path.join(VERI_KLASORU, 'pdf');
if (!fs.existsSync(PDF_KLASORU)) fs.mkdirSync(PDF_KLASORU, { recursive: true });
const pdfYolu = id => path.join(PDF_KLASORU, id.replace(/[^\w-]/g, '') + '.pdf');

const hamOku = (req, limit) => new Promise((ok, hata) => {
  const parcalar = []; let boy = 0;
  req.on('data', p => { boy += p.length; if (boy > limit) { hata(new Error('buyuk')); req.destroy(); } else parcalar.push(p); });
  req.on('end', () => ok(Buffer.concat(parcalar)));
  req.on('error', hata);
});

const govdeOku = (req) => new Promise((ok, hata) => {
  let g = '';
  req.on('data', p => { g += p; if (g.length > 1e6) req.destroy(); });
  req.on('end', () => { try { ok(JSON.parse(g || '{}')); } catch (e) { hata(e); } });
});

/* ---------- Şifreli giriş ----------
   APP_SIFRE ortam değişkeni verilirse uygulama şifre ister. */
const crypto = require('crypto');
const SIFRE = process.env.APP_SIFRE || '';
if (process.env.SIFRE_ZORUNLU === '1' && SIFRE.length < 6) {
  console.error('HATA: APP_SIFRE ayarlanmamış veya 6 karakterden kısa. Güvenlik için uygulama başlatılmadı.');
  process.exit(1);
}
const OTURUM = SIFRE ? crypto.createHmac('sha256', SIFRE).update('fatura-takip-oturum').digest('hex') : '';
const esit = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const cerezler = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c[0]).map(([k, ...v]) => [k, v.join('=')]));
const girisli = req => !SIFRE || esit(cerezler(req).oturum || '', OTURUM);

const girisSayfasi = (hata) => `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fatura Takip · Giriş</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:"Segoe UI",system-ui,sans-serif;background:radial-gradient(circle at 20% 0%,#152a5c 0%,#0a1430 55%);color:#e8edf7}
form{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:32px;width:300px;box-shadow:0 10px 40px rgba(0,0,0,.35)}
h1{font-size:24px;margin:0 0 20px}h1 span{color:#d4af37}label{font-size:13px;color:#8b97b5}
input{width:100%;box-sizing:border-box;margin:6px 0 16px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:11px 12px;color:#e8edf7;font-size:15px;outline:none}
input:focus{border-color:#3ab8ff}button{width:100%;border:none;border-radius:10px;padding:12px;font-size:15px;font-weight:600;cursor:pointer;background:linear-gradient(135deg,#d4af37,#b8912a);color:#0a1430}
.h{color:#ff7a7a;font-size:13px;margin:-6px 0 12px}</style></head><body>
<form method="POST" action="giris"><h1>Fatura <span>Takip</span></h1><label>Şifre</label><input type="password" name="sifre" autofocus required>
${hata ? '<div class="h">Şifre yanlış.</div>' : ''}<button>Giriş</button></form></body></html>`;

http.createServer(async (req, res) => {
  try {
    if (req.url === '/giris' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(girisSayfasi(false));
    }
    if (req.url === '/giris' && req.method === 'POST') {
      const govde = (await hamOku(req, 10000)).toString();
      const sifre = new URLSearchParams(govde).get('sifre') || '';
      if (!SIFRE || !esit(sifre, SIFRE)) {
        await new Promise(r => setTimeout(r, 1000)); // tahmin denemelerini yavaşlat
        res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(girisSayfasi(true));
      }
      const guvenli = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      res.writeHead(302, { 'Set-Cookie': `oturum=${OTURUM}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${guvenli}`, Location: './' });
      return res.end();
    }
    if (req.url === '/cikis') {
      res.writeHead(302, { 'Set-Cookie': 'oturum=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0', Location: 'giris' });
      return res.end();
    }
    if (!girisli(req)) {
      if (req.url.startsWith('/api/')) return json(res, 401, { hata: 'Oturum süresi doldu, lütfen tekrar giriş yapın.' });
      res.writeHead(302, { Location: 'giris' });
      return res.end();
    }

    if (req.url === '/api/faturalar' && req.method === 'GET') {
      if (SIFRE) res.setHeader('X-Giris', '1');
      return json(res, 200, oku());
    }
    if (req.url === '/api/faturalar' && req.method === 'POST') {
      const f = await govdeOku(req);
      if (!f.no || !f.tarih || !f.musteri || !f.haric) return json(res, 400, { hata: 'Eksik alan' });
      const liste = oku();
      if (liste.some(x => x.no.toLowerCase() === String(f.no).toLowerCase()))
        return json(res, 409, { hata: 'Bu fatura numarası zaten kayıtlı.' });
      const kayit = {
        id: Date.now().toString(36),
        no: String(f.no), tarih: String(f.tarih), musteri: String(f.musteri),
        haric: Number(f.haric), oran: Number(f.oran || 0), dahil: Number(f.dahil),
        aciklama: String(f.aciklama || ''), olusturma: new Date().toISOString()
      };
      liste.push(kayit); yaz(liste);
      return json(res, 201, kayit);
    }
    const pdfEslesme = req.url.match(/^\/api\/faturalar\/([\w-]+)\/pdf$/);
    if (pdfEslesme && req.method === 'POST') {
      const liste = oku();
      const i = liste.findIndex(x => x.id === pdfEslesme[1]);
      if (i < 0) return json(res, 404, { hata: 'Fatura bulunamadı' });
      let veri;
      try { veri = await hamOku(req, 20 * 1024 * 1024); } catch (e) { return json(res, 413, { hata: 'PDF 20 MB\'tan büyük olamaz' }); }
      if (veri.slice(0, 5).toString() !== '%PDF-') return json(res, 400, { hata: 'Dosya PDF değil' });
      fs.writeFileSync(pdfYolu(liste[i].id), veri);
      let ad = 'fatura.pdf';
      try { ad = decodeURIComponent(req.headers['x-dosya-adi'] || ad); } catch (e) {}
      liste[i].pdf = true; liste[i].pdfAd = ad.slice(0, 200);
      yaz(liste);
      return json(res, 200, liste[i]);
    }
    if (pdfEslesme && req.method === 'GET') {
      const y = pdfYolu(pdfEslesme[1]);
      if (!fs.existsSync(y)) return json(res, 404, { hata: 'PDF bulunamadı' });
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline' });
      return fs.createReadStream(y).pipe(res);
    }

    const idEslesme = req.url.match(/^\/api\/faturalar\/([\w-]+)$/);
    if (idEslesme && req.method === 'PUT') {
      const f = await govdeOku(req);
      const liste = oku();
      const i = liste.findIndex(x => x.id === idEslesme[1]);
      if (i < 0) return json(res, 404, { hata: 'Fatura bulunamadı' });
      if (!f.no || !f.tarih || !f.musteri || !f.haric) return json(res, 400, { hata: 'Eksik alan' });
      if (liste.some(x => x.id !== liste[i].id && x.no.toLowerCase() === String(f.no).toLowerCase()))
        return json(res, 409, { hata: 'Bu fatura numarası zaten kayıtlı.' });
      liste[i] = {
        ...liste[i],
        no: String(f.no), tarih: String(f.tarih), musteri: String(f.musteri),
        haric: Number(f.haric), oran: Number(f.oran || 0), dahil: Number(f.dahil),
        aciklama: String(f.aciklama || ''), guncelleme: new Date().toISOString()
      };
      yaz(liste);
      return json(res, 200, liste[i]);
    }
    if (idEslesme && req.method === 'DELETE') {
      const liste = oku();
      const yeni = liste.filter(x => x.id !== idEslesme[1]);
      if (yeni.length === liste.length) return json(res, 404, { hata: 'Fatura bulunamadı' });
      yaz(yeni);
      const y = pdfYolu(idEslesme[1]);
      if (fs.existsSync(y)) fs.unlinkSync(y);
      return json(res, 200, { tamam: true });
    }
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    }
    json(res, 404, { hata: 'Bulunamadı' });
  } catch (e) {
    json(res, 500, { hata: 'Sunucu hatası' });
  }
}).listen(PORT, () => console.log('Fatura Takip çalışıyor: http://localhost:' + PORT));
