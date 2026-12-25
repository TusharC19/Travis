const express = require("express"),
  app = express(),
  { DatabaseSync } = require("node:sqlite"),
  db = new DatabaseSync("travel.db"),
  { fetch, EnvHttpProxyAgent } = require("undici"),
  dispatcher = new EnvHttpProxyAgent();
db.exec("CREATE TABLE IF NOT EXISTS trips(id TEXT PRIMARY KEY,data TEXT)");
app.use(express.json({ limit: "1mb" }), express.static("public"));
for (const [name, file] of Object.entries({
  "map.js": "maplibre-gl/dist/maplibre-gl.js",
  "map.css": "maplibre-gl/dist/maplibre-gl.css",
  "icons.js": "lucide/dist/umd/lucide.min.js",
  "font.woff2":
    "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
}))
  app.get("/" + name, (req, res) =>
    res.sendFile(__dirname + "/node_modules/" + file),
  );
app.use("/api", (req, res, next) => {
  let id = req.headers["x-trip"];
  if (!/^[a-f0-9]{32}$/.test(id)) return res.sendStatus(400);
  req.id = id;
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/api/state", (r, s) =>
  s.json({
    state: JSON.parse(
      db.prepare("SELECT data FROM trips WHERE id=?").get(r.id)?.data || "null",
    ),
    ai: !!process.env.OPENAI_API_KEY,
    key: process.env.GOOGLE_MAPS_BROWSER_KEY,
  }),
);
app.put("/api/state", (r, s) => {
  db.prepare("INSERT OR REPLACE INTO trips VALUES(?,?)").run(
    r.id,
    JSON.stringify(r.body),
  );
  s.json(true);
});
async function remote(url, options = {}) {
  let r = await fetch(url, {
    dispatcher,
    signal: AbortSignal.timeout(18000),
    ...options,
  });
  if (!r.ok) throw Error(r.status);
  return r.json();
}
app.get("/api/search", async (r, s) => {
  let data = await remote(
    "https://photon.komoot.io/api/?q=" +
      encodeURIComponent(String(r.query.q).slice(0, 180)) +
      "&limit=8&lang=en",
  );
  s.json(
    data.features
      .map(({ properties: p, geometry: g }) => ({
        name: p.name || p.street,
        desc: [p.city, p.country].filter(Boolean).join(", "),
        xy: g.coordinates,
      }))
      .filter((p) => p.name),
  );
});
app.get("/api/signals", async (r, s) => {
  let [x, y] = String(r.query.xy).split(",").map(Number);
  if (!Number.isFinite(x + y)) return s.sendStatus(400);
  let query =
    '[out:json][timeout:12];node["highway"="traffic_signals"](around:1200,' +
    y +
    "," +
    x +
    ");out;";
  let data = await remote(
    "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query),
  );
  s.json(data.elements.map((p) => [p.lon, p.lat]));
});
app.post("/api/ask", async (r, s) => {
  if (!process.env.OPENAI_API_KEY) return s.sendStatus(503);
  let a = await remote("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.OPENAI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      instructions:
        "Give concise travel advice in plain text. No live data. Avoid claiming to edit trips.",
      input: JSON.stringify(r.body).slice(0, 6000),
      max_output_tokens: 500,
    }),
  });
  s.json(
    a.output
      .flatMap((i) => i.content || [])
      .map((i) => i.text)
      .join(""),
  );
});
app.use((err, r, s, next) => {
  console.warn(err.message);
  s.status(502).json(null);
});
app.listen(3000);
