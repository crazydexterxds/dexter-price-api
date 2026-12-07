// Dexter Price API — live crypto spot prices, paid per call in USDC on Base via x402.
const FACILITATOR = "https://x402.org/facilitator";
const PAY_TO = "0x9f3c2600c5a1dE6FfF3a8a5d17753f11bb8b194D";
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const SYMBOLS = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", XRP: "ripple", DOGE: "dogecoin",
  ADA: "cardano", AVAX: "avalanche-2", LINK: "chainlink", DOT: "polkadot", MATIC: "matic-network",
  LTC: "litecoin", NEAR: "near", UNI: "uniswap", ATOM: "cosmos", ARB: "arbitrum", OP: "optimism",
  INJ: "injective-protocol", SUI: "sui", APT: "aptos", PEPE: "pepe", WIF: "dogwifcoin", BONK: "bonk",
};

function originOf(req) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return `${proto}://${host}`;
}

function offer(origin) {
  return {
    x402Version: 2,
    error: "Payment required",
    resource: {
      url: `${origin}/price`,
      description: "Live USD price for a crypto asset (CoinGecko).",
      mimeType: "application/json",
      serviceName: "Dexter Price API",
    },
    accepts: [
      {
        scheme: "exact",
        network: "eip155:8453",
        amount: "5000",
        asset: USDC_BASE,
        payTo: PAY_TO,
        maxTimeoutSeconds: 120,
        extra: { name: "USD Coin", version: "2" },
      },
    ],
  };
}

function cors(res) {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-expose-headers", "PAYMENT-REQUIRED, PAYMENT-RESPONSE");
  res.setHeader("access-control-allow-headers", "PAYMENT-SIGNATURE, content-type");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
}

async function fetchPrice(id) {
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true&include_last_updated_at=true`;
  const r = await fetch(url, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  const j = await r.json();
  const d = j[id];
  if (!d) throw new Error("unknown asset");
  return {
    asset: id,
    price_usd: d.usd,
    change_24h_pct: d.usd_24h_change ?? null,
    market_cap_usd: d.usd_market_cap ?? null,
    last_updated_at: d.last_updated_at ? new Date(d.last_updated_at * 1000).toISOString() : null,
    source: "coingecko",
  };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const off = offer(originOf(req));
  const encoded = req.headers["payment-signature"];
  if (!encoded) {
    res.setHeader("PAYMENT-REQUIRED", Buffer.from(JSON.stringify(off)).toString("base64"));
    return res.status(402).json(off);
  }
  let payment;
  try {
    payment = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  } catch {
    return res.status(400).json({ error: "Invalid payment" });
  }
  const body = { x402Version: 2, paymentPayload: payment, paymentRequirements: off.accepts[0] };
  const headers = { "content-type": "application/json" };
  const verify = await fetch(`${FACILITATOR}/verify`, { method: "POST", headers, body: JSON.stringify(body) });
  const verified = await verify.json().catch(() => ({}));
  if (!verify.ok || !verified.isValid) return res.status(402).json({ error: "Payment verification failed" });
  const settle = await fetch(`${FACILITATOR}/settle`, { method: "POST", headers, body: JSON.stringify(body) });
  const settlement = await settle.json().catch(() => ({}));
  if (!settle.ok || !settlement.success) return res.status(502).json({ error: "Payment settlement failed" });

  let asset = "bitcoin";
  const b = req.body || {};
  if (b.asset) asset = String(b.asset).toLowerCase();
  else if (b.symbol) asset = SYMBOLS[String(b.symbol).toUpperCase()] || String(b.symbol).toLowerCase();
  try {
    const result = await fetchPrice(asset);
    res.setHeader("PAYMENT-RESPONSE", Buffer.from(JSON.stringify(settlement)).toString("base64"));
    return res.status(200).json(result);
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
