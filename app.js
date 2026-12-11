// Simple USDT/BRL rate server with markup applied on the backend.
// Requires Node.js 18+ (built-in fetch). No dependencies.
//
// Run:   MARKUP_PCT=1.5 node server.js
// Open:  http://localhost:3000

const http = require("http");

// ---- Configuration ----
const MARKUP_PCT = parseFloat(process.env.MARKUP_PCT ?? "0.35"); // e.g. 1.5 = +1.5%
const PORT = process.env.PORT || 3000;
const SYMBOL = "USDTBRL";
const HOSTS = ["https://api.binance.com", "https://data-api.binance.vision"];
const CACHE_MS = 5000;

let cache = { rate: null, time: 0 };

async function getBid() {
  for (const host of HOSTS) {
    try {
      const r = await fetch(`${host}/api/v3/ticker/bookTicker?symbol=${SYMBOL}`);
      if (r.ok) return parseFloat((await r.json()).bidPrice);
    } catch (e) { /* try next host */ }
  }
  throw new Error("Binance unavailable");
}

async function getRate() {
  if (Date.now() - cache.time > CACHE_MS) {
    const bid = await getBid();
    cache = { rate: bid * (1 + MARKUP_PCT / 100), time: Date.now() };
  }
  return cache.rate;
}

const PAGE = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>USDT/BRL</title>
<style>
  body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
       font-family:system-ui,sans-serif;background:#0f1115;color:#fff}
  .label{font-size:18px;color:#888}
  .rate{font-size:64px;font-weight:700;color:#f0b90b;font-variant-numeric:tabular-nums}
</style></head>
<body>
  <div class="label">USDT/BRL</div>
  <div class="rate" id="rate">—</div>
<script>
  async function load(){
    try{
      const d = await (await fetch('/api/rate')).json();
      document.getElementById('rate').textContent =
        d.rate.toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:4});
    }catch(e){}
  }
  load(); setInterval(load, 5000);
</script>
</body></html>`;

http.createServer(async (req, res) => {
  if (req.url === "/api/rate") {
    try {
      const rate = await getRate();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ rate: +rate.toFixed(4) }));
    } catch (e) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "rate unavailable" }));
    }
  } else {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(PAGE);
  }
}).listen(PORT, () => console.log(`Running on http://localhost:${PORT} (markup ${MARKUP_PCT}%)`));