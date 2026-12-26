const $ = id => document.getElementById(id);
const rs = p => "₹" + (p / 100).toLocaleString("en-IN");
const say = t => { $("msg").textContent = t; };
async function api(url, body) {
  const r = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
}
// textContent only, so user input can never run as HTML.
function row(list, text, actions = []) {
  const li = document.createElement("li"); li.textContent = text;
  for (const [label, fn] of actions) {
    const b = document.createElement("button"); b.textContent = label;
    b.onclick = () => fn().then(load).catch(e => say(e.message));
    li.append(" ", b);
  }
  list.append(li);
}
async function load() {
  let s;
  try { s = await api("/api/state"); } catch { $("guest").hidden = false; $("app").hidden = true; return; }
  const admin = s.user.role === "admin";
  $("guest").hidden = true; $("app").hidden = false; $("adminBox").hidden = !admin;
  $("who").textContent = s.user.name + " · Wallet " + rs(s.user.balance);
  $("order").hidden = $("funds").hidden = $("plan").hidden = $("keyBox").hidden = admin;
  $("support").textContent = s.support ? "Support: " + s.support : "";
  const sel = $("order").service;
  const sig = JSON.stringify(s.services);
  if (sel.dataset.sig !== sig) {
    sel.dataset.sig = sig;
    sel.replaceChildren(...s.services.map(x => new Option(`${x.name}: ₹${x.price} per 1,000`, x.name)));
  }
  $("upi").textContent = s.upi ? "Pay to UPI ID " + s.upi + ", then enter the UTR." : "Payments are not set up yet.";
  for (const id of ["orders", "fundList", "users"]) $(id).replaceChildren();
  for (const o of s.orders) row($("orders"), `#${o.id} ${o.service} × ${o.quantity} · ${rs(o.amount)} · ${o.status} · ${o.link}${admin ? " · " + o.email : ""}`,
    admin && ["pending", "in-progress"].includes(o.status) ? ["in-progress", "completed", "cancelled"].map(x => [x, () => api("/api/admin/orders/" + o.id, { status: x })]) : []);
  for (const f of s.funds) row($("fundList"), `${rs(f.amount)} · UTR ${f.utr} · ${f.status}${admin ? " · " + f.email : ""}`,
    admin && f.status === "pending" ? ["approved", "rejected"].map(x => [x, () => api("/api/admin/funds/" + f.id, { status: x })]) : []);
  for (const u of s.users) row($("users"), `${u.name} · ${u.email} · ${rs(u.balance)}`, [["Reset password", async () => { const r = await api(`/api/admin/users/${u.id}/reset`, {}); prompt("Temporary password (shown once):", r.password); }]]);
}
const urls = { login: "/api/login", register: "/api/register", order: "/api/orders", funds: "/api/funds", password: "/api/password", plan: "/api/plans", svc: "/api/admin/services" };
for (const [id, url] of Object.entries(urls)) $(id).onsubmit = async e => {
  e.preventDefault();
  const form = e.target, data = Object.fromEntries(new FormData(form));
  for (const k of ["quantity", "amount"]) if (k in data) data[k] = Number(data[k]);
  try { await api(url, data); form.reset(); say("Done."); await load(); } catch (err) { say(err.message); }
};
$("apiBtn").onclick = async () => {
  try {
    const d = await api("/api/admin/provider", {});
    $("apiBal").textContent = `Balance: ${d.balance.balance} ${d.balance.currency}`;
    $("apiList").replaceChildren();
    for (const s of d.services) row($("apiList"), `ID ${s.service} · ${s.name} · rate ${s.rate} · min ${s.min} · max ${s.max}`);
  } catch (e) { say(e.message); }
};
$("keyBtn").onclick = async () => {
  try { $("keyOut").textContent = "Copy now, shown once: " + (await api("/api/key", {})).key; } catch (e) { say(e.message); }
};
$("logout").onclick = () => api("/api/logout", {}).then(() => location.reload());
setInterval(() => { if (!document.hidden && !$("app").hidden) load(); }, 10000);
load();
