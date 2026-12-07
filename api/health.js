export default function handler(req, res) {
  res.setHeader("access-control-allow-origin", "*");
  return res.status(200).json({ ok: true, service: "Dexter Price API", version: "1.0.0" });
}
