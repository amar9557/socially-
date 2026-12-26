const express = require("express"), crypto = require("crypto"), fs = require("fs"), path = require("path");
const { DatabaseSync } = require("node:sqlite");
try { process.loadEnvFile(path.join(__dirname, ".env")); } catch {}
const env = process.env, PROD = env.NODE_ENV === "production";
const DIR = env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(path.join(DIR, "backups"), { recursive: true });
const db = new DatabaseSync(path.join(DIR, "panel.db"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT, role TEXT DEFAULT 'customer', balance INTEGER DEFAULT 0 CHECK(balance>=0));
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), expires INTEGER);
CREATE TABLE IF NOT EXISTS funds(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), amount INTEGER, utr TEXT UNIQUE, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), service TEXT, link TEXT, quantity INTEGER, amount INTEGER, status TEXT DEFAULT 'pending', created TEXT DEFAULT CURRENT_TIMESTAMP);`);
const q = (sql, ...a) => db.prepare(sql).all(...a), one = (sql, ...a) => db.prepare(sql).get(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
const tx = fn => { db.exec("BEGIN IMMEDIATE"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } };
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

const hash = (p, salt = crypto.randomBytes(16).toString("hex")) => salt + ":" + crypto.scryptSync(p, salt, 64).toString("hex");
const verify = (p, stored) => crypto.timingSafeEqual(Buffer.from(hash(p, stored.split(":")[0])), Buffer.from(stored));
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const password = p => (typeof p === "string" && p.length >= 8 && p.length <= 100) ? p : fail(400, "Password must be 8 to 100 characters.");

const ADMIN = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
if (ADMIN && !one("SEL  {ECT 1 FROM users WHERE role='admin'")) {
  if (String(env.ADMIN_PASSWORD || "").length >= 12) run("INSERT INTO users(name,email,pass,role) VALUES('Admin',?,?,'admin')", ADMIN, hash(env.ADMIN_PASSWORD));
  else console.warn("Set ADMIN_PASSWORD (12+ characters) to create the admin.");
}

// Prices are rupees per 1,000.
const SERVICES = Object.entries({
  YouTube: { 
    { 
      subscribers: [
  { serviceI-d: "3604",serviceName : "Youtube Subscribers | Worldwide | 50 /Day | NON Drop | 30 Days Refill", price: 2500 },
  { serviceId: "1237", serviceName: "Youtube Subscribers | 𝟭𝟬𝟬% 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 𝟱𝟬𝟬 /𝗗𝗔𝗬 | 60 Days Refill | Instant | Max : 100K |", price: 2700 },
  { serviceId: "1238", serviceName: "Youtube Subscribers | 𝟭𝟬𝟬% 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 𝟱𝟬𝟬 /𝗗𝗔𝗬 | 90 Days Refill | Instant | Max : 100K |", price: 3000 },
  { serviceId: "3603",serviceName : "Youtube Subscribers | Worldwide | 50 /Day | 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 365 Days Refill", price: 3600 },],
    } 
    {
      views:[
  { serviceId: "609",serviceName : "Youtube Views | High Quality | 10K /Day | Non Drop | 30 Days Refill | Instant | Max : 10M ", price: 150 },
  { serviceId: "610", serviceName: "Youtube Views | High Quality | 10K-20K /Day | Non Drop | 60 Days Refill | Instant | Max : 50M |", price: 200 },
  { serviceId: "611", serviceName: "Youtube Views | High Quality | 10K /Day | Non Drop | 90 Days Refill | Instant | Max : 10M |", price: 300 },
  { serviceId: "612",serviceName : "Youtube Views Watch Hours | 100% Real Views | 30K / Day | Non-Drop | Lifetime Refill | Instant | Max : 1M |", price: 400},],
    }
    {
      Comments:[
  { serviceId: "3529", serviceName: "Youtube Comments Created by AI | Auto-Generated Comments Based on Your Content | 30 Days Refill |", price: 300 },
  { serviceId: "1298",serviceName : "Youtube Comments | Real | Custom | Non Drop | Lifetime Guarantee |", price: 400},], 
    }
     { 
      Likes:[
  { serviceId: "1189", serviceName: "Youtube Subscribers | 𝟭𝟬𝟬% 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 𝟱𝟬𝟬 /𝗗𝗔𝗬 | 30 Days Refill | Instant | Max : 100K |", price: 50 },
  { serviceId: "1191", serviceName: "Youtube Likes | High Quality Account | 100K / Day | 𝟭𝟬𝟬% 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 90 Days Refill | 𝟭 𝗠𝗜𝗡𝗨𝗧𝗘 𝗖𝗢𝗠𝗣𝗟𝗘𝗧𝗘 | Max : 50K |", price: 120 }, 
  { serviceId: "1189", serviceName: "Youtube Likes | High Quality Account | 100K / Day | 𝟭𝟬𝟬% 𝗡𝗢𝗡 𝗗𝗥𝗢𝗣 | 365 Days Refill | 𝟭 𝗠𝗜𝗡𝗨𝗧𝗘 𝗖𝗢𝗠𝗣𝗟𝗘𝗧𝗘 | Max : 50K |", price: 200},],    
      }}
    Instagram: {
      {
        Followers:[
  { serviceId: "3061", serviceName: "Instagram Followers 👥 | Old Accounts 🕰️ | 10K/Day ⚡ | Low 𝗗𝗥𝗢𝗣 💧 | 30 Days Refill ♻️ ", price: 200},  
  { serviceId: "3062", serviceName: "Instagram Followers 👥 | Old Accounts 🕰️ | 10K/Day ⚡ | Low 𝗗𝗥𝗢𝗣 💧 | 60 Days Refill ♻️", price: 300},       
  { serviceId: "3063", serviceName: "Instagram Followers 👥 | Old Accounts 🕰️ | 10K/Day ⚡ | Low 𝗗𝗥𝗢𝗣 💧 | 90 Days Refill ♻️", price: 400}     
  { serviceId: "3064", serviceName: "Instagram Followers 👥 | Old Accounts 🕰️ | 10K/Day ⚡ | Low 𝗗𝗥𝗢𝗣 💧 | 365 Days Refill ♻️" price: 500},],
    }
    }
      })
  
}).flatMap(([p, list]) => Object.entries(list).map(([n, price]) => ({ name: p + " " + n, price })));

const FEE = 150; // ₹1.50 transaction fee, in paise

const app = express();
if (PROD) app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.set({ "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", ...(PROD && { "Strict-Transport-Security": "max-age=31536000" }) });
  // Block cross-site writes: JSON only, plus browser origin check.
  if (req.method !== "GET" && (!req.is("application/json") || req.get("sec-fetch-site") === "cross-site")) return res.status(403).json({ error: "Request blocked." });
  next();
});
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

const hits = new Map();
const limit = (req, res, next) => {
  const now = Date.now(), list = (hits.get(req.ip) || []).filter(t => now - t < 9e5);
  if (list.length >= 20) return res.status(429).json({ error: "Too many attempts. Try again later." });
  hits.set(req.ip, [...list, now]); next();
};
const cookie = req => (req.headers.cookie || "").match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1] || "";
function login(res, id) {
  const token = crypto.randomBytes(32).toString("hex");
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  run("INSERT INTO sessions VALUES(?,?,?)", sha(token), id, Date.now() + 6048e5);
  res.cookie("sid", token, { httpOnly: true, sameSite: "strict", secure: PROD, maxAge: 6048e5 }).json({ ok: true });
}
const auth = (req, res, next) => {
  req.user = one("SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>?", sha(cookie(req)), Date.now());
  req.user ? next() : res.status(401).json({ error: "Please log in." });
};
const admin = [auth, (req, res, next) => req.user.role === "admin" ? next() : res.status(403).json({ error: "Admin only." })];

app.post("/api/register", limit, (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 60), email = String(req.body.email || "").trim().toLowerCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) fail(400, "Enter a valid name and email.");
  if (email === ADMIN || one("SELECT 1 FROM users WHERE email=?", email)) fail(409, "This email cannot be registered.");
  login(res, run("INSERT INTO users(name,email,pass) VALUES(?,?,?)", name, email, hash(password(req.body.password))).lastInsertRowid);
});
app.post("/api/login", limit, (req, res) => {
  const u = one("SELECT * FROM users WHERE email=?", String(req.body.email || "").trim().toLowerCase());
  if (!u || !verify(String(req.body.password || "").slice(0, 100), u.pass)) fail(401, "Wrong email or password.");
  login(res, u.id);
});
app.post("/api/logout", (req, res) => { run("DELETE FROM sessions WHERE token=?", sha(cookie(req))); res.clearCookie("sid").json({ ok: true }); });
app.post("/api/password", limit, auth, (req, res) => {
  if (!verify(String(req.body.current || "").slice(0, 100), req.user.pass)) fail(401, "Current password is wrong.");
  run("UPDATE users SET pass=? WHERE id=?", hash(password(req.body.next)), req.user.id);
  run("DELETE FROM sessions WHERE user_id=?", req.user.id);
  login(res, req.user.id);
});

app.get("/api/state", auth, (req, res) => {
  const isAdmin = req.user.role === "admin", where = isAdmin ? "" : "WHERE x.user_id=" + Number(req.user.id);
  const list = t => q(`SELECT x.*, u.email FROM ${t} x JOIN users u ON u.id=x.user_id ${where} ORDER BY x.id DESC LIMIT 200`);
  res.json({ user: { name: req.user.name, role: req.user.role, balance: req.user.balance }, services: SERVICES, upi: env.UPI_ID || "", support: env.SUPPORT_CONTACT || "", orders: list("orders"), funds: list("funds"), users: isAdmin ? q("SELECT id,name,email,balance FROM users WHERE role='customer'") : [] });
});

// Money is stored in paise (integers).
app.post("/api/funds", auth, (req, res) => {
  const amount = Number(req.body.amount), utr = String(req.body.utr || "").trim();
  if (!Number.isInteger(amount) || amount < 50 || amount > 50000) fail(400, "Amount must be ₹50 to ₹50,000.");
  if (!/^\d{12}$/.test(utr)) fail(400, "UTR must be 12 digits.");
  if (one("SELECT 1 FROM funds WHERE utr=?", utr)) fail(409, "This UTR was already submitted.");
  run("INSERT INTO funds(user_id,amount,utr) VALUES(?,?,?)", req.user.id, amount * 100, utr);
  res.json({ ok: true });
});
app.post("/api/orders", auth, (req, res) => {
  const s = SERVICES.find(x => x.name === req.body.service), quantity = Number(req.body.quantity), link = String(req.body.link || "").trim();
  if (!s) fail(400, "Choose a service.");
  if (!Number.isInteger(quantity) || quantity < 1000 || quantity > 10000 || quantity % 1000) fail(400, "Quantity: 1,000 to 10,000 in steps of 1,000.");
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(link) || link.length > 500) fail(400, "Enter a public https link.");
  const amount = s.price * quantity / 10 + FEE; // paise, includes fee
  tx(() => {
    if (!run("UPDATE users SET balance=balance-? WHERE id=? AND balance>=?", amount, req.user.id, amount).changes) fail(402, "Not enough balance. Add funds first.");
    run("INSERT INTO orders(user_id,service,link,quantity,amount) VALUES(?,?,?,?,?)", req.user.id, s.name, link, quantity, amount);
  });
  res.json({ ok: true });
});

app.post("/api/admin/funds/:id", admin, (req, res) => {
  const status = req.body.status;
  if (!["approved", "rejected"].includes(status)) fail(400, "Bad status.");
  tx(() => {
    const f = one("SELECT * FROM funds WHERE id=? AND status='pending'", Number(req.params.id)) || fail(409, "Already reviewed.");
    run("UPDATE funds SET status=? WHERE id=?", status, f.id);
    if (status === "approved") run("UPDATE users SET balance=balance+? WHERE id=?", f.amount - FEE, f.user_id);
  });
  res.json({ ok: true });
});
app.post("/api/admin/orders/:id", admin, (req, res) => {
  const status = req.body.status;
  if (!["in-progress", "completed", "cancelled"].includes(status)) fail(400, "Bad status.");
  tx(() => {
    const o = one("SELECT * FROM orders WHERE id=? AND status IN ('pending','in-progress')", Number(req.params.id)) || fail(409, "Order is closed.");
    run("UPDATE orders SET status=? WHERE id=?", status, o.id);
    if (status === "cancelled") run("UPDATE users SET balance=balance+? WHERE id=?", o.amount, o.user_id);
  });
  res.json({ ok: true });
});
app.post("/api/admin/users/:id/reset", admin, (req, res) => {
  const temp = crypto.randomBytes(9).toString("base64url"), id = Number(req.params.id);
  if (!run("UPDATE users SET pass=? WHERE id=? AND role='customer'", hash(temp), id).changes) fail(404, "Not found.");
  run("DELETE FROM sessions WHERE user_id=?", id);
  res.json({ password: temp });
});

// ===== Owner API: manage services =====
db.exec("CREATE TABLE IF NOT EXISTS services(name TEXT PRIMARY KEY, price INTEGER)");
if (!one("SELECT 1 FROM services")) for (const s of SERVICES) run("INSERT OR IGNORE INTO services VALUES(?,?)", s.name, s.price);
const reload = () => SERVICES.splice(0, SERVICES.length, ...q("SELECT name,price FROM services ORDER BY name"));
reload();
app.post("/api/admin/services", admin, (req, res) => {
  const name = String(req.body.name || "").trim(), price = Number(req.body.price);
  if (!name || name.length > 100) fail(400, "Enter a service name.");
  if (!Number.isInteger(price) || price < 0 || price > 100000) fail(400, "Price must be a whole number (0 removes).");
  if (price === 0) run("DELETE FROM services WHERE name=?", name);
  else run("INSERT INTO services VALUES(?,?) ON CONFLICT(name) DO UPDATE SET price=excluded.price", name, price);
  reload();
  res.json({ ok: true });
});

// ===== Plans: change prices (₹) here =====
const PLANS = { "7 Days": 499, "1 Month": 1499, "3 Months": 3999, "1 Year": 12999 };
app.post("/api/plans", auth, (req, res) => {
  const plan = String(req.body.plan), platform = String(req.body.platform), link = String(req.body.link || "").trim();
  if (!Object.hasOwn(PLANS, plan) || !["YouTube", "Instagram", "Facebook", "Snapchat"].includes(platform)) fail(400, "Choose a platform and plan.");
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(link) || link.length > 500) fail(400, "Enter a public https link.");
  const amount = PLANS[plan] * 100 + FEE;
  tx(() => {
    if (!run("UPDATE users SET balance=balance-? WHERE id=? AND balance>=?", amount, req.user.id, amount).changes) fail(402, "Not enough balance. Add funds first.");
    run("INSERT INTO orders(user_id,service,link,quantity,amount) VALUES(?,?,?,1,?)", req.user.id, platform + " Promotion Plan - " + plan, link, amount);
  });
  res.json({ ok: true });
});

// ===== Customer API =====
db.exec("CREATE TABLE IF NOT EXISTS api_keys(user_id INTEGER PRIMARY KEY REFERENCES users(id), hash TEXT UNIQUE)");

// Logged-in user creates a key (a new key replaces the old one)
app.post("/api/key", limit, auth, (req, res) => {
  const key = crypto.randomBytes(32).toString("hex");
  run("INSERT INTO api_keys VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET hash=excluded.hash", req.user.id, sha(key));
  res.json({ key });
});

const byKey = (req, res, next) => {
  req.user = one("SELECT u.* FROM users u JOIN api_keys k ON k.user_id=u.id WHERE k.hash=?", sha(req.get("x-api-key") || ""));
  req.user ? next() : res.status(401).json({ error: "Invalid API key." });
};

app.get("/api/v1/services", byKey, (req, res) => res.json(SERVICES));
app.get("/api/v1/balance", byKey, (req, res) => res.json({ balance: req.user.balance / 100, currency: "INR" }));
app.get("/api/v1/orders/:id", byKey, (req, res) => {
  const o = one("SELECT id,service,quantity,status FROM orders WHERE id=? AND user_id=?", Number(req.params.id), req.user.id) || fail(404, "Order not found.");
  res.json(o);
});
app.post("/api/v1/orders", byKey, (req, res) => {
  const s = SERVICES.find(x => x.name === req.body.service), quantity = Number(req.body.quantity), link = String(req.body.link || "").trim();
  if (!s) fail(400, "Unknown service.");
  if (!Number.isInteger(quantity) || quantity < 1000 || quantity > 10000 || quantity % 1000) fail(400, "Quantity: 1,000 to 10,000 in steps of 1,000.");
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(link) || link.length > 500) fail(400, "Enter a public https link.");
  const amount = s.price * quantity / 10 + FEE;
  const id = tx(() => {
    if (!run("UPDATE users SET balance=balance-? WHERE id=? AND balance>=?", amount, req.user.id, amount).changes) fail(402, "Not enough balance.");
    return Number(run("INSERT INTO orders(user_id,service,link,quantity,amount) VALUES(?,?,?,?,?)", req.user.id, s.name, link, quantity, amount).lastInsertRowid);
  });
  res.json({ order: id });
});

// Provider check: balance and service list only. Places no orders.
async function provider(action) {
  const key = env.SMMFREE_API_KEY, url = env.SMMFREE_API_URL;
  if (!key || !url) fail(400, "Set SMMFREE_API_KEY and SMMFREE_API_URL first.");
  try {
    const r = await fetch(url, { method: "POST", body: new URLSearchParams({ key, action }), signal: AbortSignal.timeout(15000) });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.error || r.status);
    return d;
  } catch (e) { console.error("Provider:", e.message); fail(502, "Provider did not accept the request. Check the key and API URL."); }
}
app.post("/api/admin/provider", admin, async (req, res, next) => {
  try {
    const [balance, services] = await Promise.all([provider("balance"), provider("services")]);
    res.json({ balance, services });
  } catch (e) { next(e); }
});

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : "Server error." });
});

function backup() {
  const dir = path.join(DIR, "backups"), file = path.join(dir, new Date().toISOString().slice(0, 10) + ".db");
  fs.rmSync(file, { force: true });
  db.prepare("VACUUM INTO ?").run(file);
  fs.readdirSync(dir).sort().slice(0, -14).forEach(f => fs.rmSync(path.join(dir, f)));
}
backup(); setInterval(backup, 36e5).unref();
app.listen(env.PORT || 3000, () => console.log("Running on port " + (env.PORT || 3000)));
