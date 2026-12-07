const PAY_TO = "0x9f3c2600c5a1dE6FfF3a8a5d17753f11bb8b194D";
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

export default function handler(req, res) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = `${proto}://${host}`;
  res.setHeader("access-control-allow-origin", "*");
  return res.status(200).json({
    openapi: "3.0.3",
    info: {
      title: "Dexter Price API",
      version: "1.0.0",
      description: "Live crypto spot prices in USD, paid per call in USDC on Base via x402.",
    },
    servers: [{ url: origin }],
    paths: {
      "/price": {
        post: {
          summary: "Get the live USD price of a crypto asset",
          description: 'POST {"asset": "bitcoin"} (CoinGecko id) or {"symbol": "BTC"}. Returns price_usd, 24h change %, market cap, and timestamp.',
          "x-payment-info": {
            protocols: ["x402"],
            price: { mode: "fixed", currency: "USD", amount: "0.005" },
            x402: {
              scheme: "exact",
              network: "eip155:8453",
              amount: "5000",
              asset: USDC_BASE,
              payTo: PAY_TO,
              maxTimeoutSeconds: 120,
              extra: { name: "USD Coin", version: "2" },
            },
            scheme: "exact",
            network: "eip155:8453",
            amount: "5000",
            asset: USDC_BASE,
            payTo: PAY_TO,
            maxTimeoutSeconds: 120,
            extra: { name: "USD Coin", version: "2" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    asset: { type: "string", description: "CoinGecko coin id, e.g. bitcoin, ethereum, solana" },
                    symbol: { type: "string", description: "Ticker symbol, e.g. BTC, ETH, SOL" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "Price result",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      asset: { type: "string" },
                      symbol: { type: "string" },
                      price_usd: { type: "number" },
                      change_24h_pct: { type: "number" },
                      market_cap_usd: { type: "number" },
                      timestamp: { type: "string", format: "date-time" },
                    },
                  },
                },
              },
            },
            "402": {
              description: "Payment required — x402 challenge: pay 0.005 USDC on Base (eip155:8453) to the payTo address, then retry with the X-PAYMENT header.",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      x402Version: { type: "integer" },
                      accepts: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            scheme: { type: "string" },
                            network: { type: "string" },
                            amount: { type: "string" },
                            asset: { type: "string" },
                            payTo: { type: "string" },
                            maxTimeoutSeconds: { type: "integer" },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}
