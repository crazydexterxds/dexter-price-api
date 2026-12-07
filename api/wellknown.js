export default function handler(req, res) {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = `${proto}://${host}`;
  res.setHeader("access-control-allow-origin", "*");
  return res.status(200).json({
    version: 2,
    resources: [
      { url: `${origin}/price`, method: "POST", description: "Live crypto USD price (CoinGecko), 0.005 USDC per call." },
    ],
  });
}
