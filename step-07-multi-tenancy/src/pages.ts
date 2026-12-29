// Sign-in aur consent ke pages. Ye sirf HTML hain, koi dynamic text server par nahi judta.
// Browser mein JS URL ki "signed query" (location.search) wapas Better Auth ko bhejti hai,
// taake wo authorization flow wahin se aage chalaye.

const STYLE = `
body{font-family:system-ui,sans-serif;max-width:380px;margin:60px auto;padding:0 16px}
h1{font-size:22px}label{display:block;margin-top:12px;font-size:14px}
input{width:100%;padding:8px;margin-top:4px;box-sizing:border-box}
button{margin-top:16px;padding:10px 14px;cursor:pointer}
.link{background:none;border:none;color:#0645ad;text-decoration:underline;padding:0}
#msg{color:#b00020;margin-top:12px;font-size:14px}
dt{font-weight:600;margin-top:10px}dd{margin:2px 0 0 0;word-break:break-all}
`;

export function signInPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in</title><style>${STYLE}</style></head>
<body>
<h1 id="title">Sign in</h1>
<form id="f">
  <div id="nameRow" hidden>
    <label>Name <input id="name" autocomplete="name"></label>
  </div>
  <label>Email <input id="email" type="email" required autocomplete="email"></label>
  <label>Password <input id="password" type="password" minlength="8" required autocomplete="current-password"></label>
  <button id="btn" type="submit">Sign in</button>
  <button id="toggle" class="link" type="button">Create an account</button>
</form>
<p id="msg"></p>
<script>
var q = location.search.slice(1);
// Invitation links can send a signed-in user back with #next=<local path>.
// Only local paths are allowed, so this can never redirect to another site.
var hashParams = new URLSearchParams(location.hash.slice(1));
var next = hashParams.get("next");
if (!next || next.charAt(0) !== "/" || next.charAt(1) === "/" || next.charAt(1) === "\\\\") next = null;
var mode = "in";
function el(id) { return document.getElementById(id); }
function setMode(m) {
  mode = m;
  el("title").textContent = m === "in" ? "Sign in" : "Create account";
  el("btn").textContent = m === "in" ? "Sign in" : "Create account";
  el("toggle").textContent = m === "in" ? "Create an account" : "I already have an account";
  el("nameRow").hidden = m === "in";
  el("name").required = m === "up";
}
el("toggle").addEventListener("click", function () { setMode(mode === "in" ? "up" : "in"); });

async function post(path, body) {
  var r = await fetch("/api/auth" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  var data = null;
  try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, data: data };
}

el("f").addEventListener("submit", async function (e) {
  e.preventDefault();
  el("msg").textContent = "";
  var email = el("email").value;
  var password = el("password").value;
  if (mode === "up") {
    var up = await post("/sign-up/email", { name: el("name").value, email: email, password: password });
    if (!up.ok) { el("msg").textContent = (up.data && up.data.message) || "Sign up failed"; return; }
  }
  var body = { email: email, password: password };
  if (q) body.oauth_query = q;
  var res = await post("/sign-in/email", body);
  if (!res.ok) { el("msg").textContent = (res.data && res.data.message) || "Sign in failed"; return; }
  if (res.data && res.data.url) { location.href = res.data.url; }
  else if (next) { location.href = next; }
  else { el("msg").textContent = "Signed in. You can go back to your app."; }
});
</script>
</body></html>`;
}

export function consentPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Allow access</title><style>${STYLE}</style></head>
<body>
<h1>Allow access?</h1>
<p>An app wants to use your notes. Check the details below.</p>
<dl>
  <dt>App (client ID)</dt><dd id="client"></dd>
  <dt>Sends you back to</dt><dd id="redirect"></dd>
  <dt>Permissions asked</dt><dd id="scope"></dd>
</dl>
<button id="allow">Allow</button>
<button id="deny">Deny</button>
<p id="msg"></p>
<script>
var q = location.search.slice(1);
var p = new URLSearchParams(location.search);
function el(id) { return document.getElementById(id); }
// textContent istemal hota hai (innerHTML nahi), kyunke ye values client ne chuni hain.
el("client").textContent = p.get("client_id") || "(unknown)";
el("redirect").textContent = p.get("redirect_uri") || "(unknown)";
el("scope").textContent = p.get("scope") || "(none)";

async function answer(accept) {
  el("msg").textContent = "";
  var r = await fetch("/api/auth/oauth2/consent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ accept: accept, oauth_query: q })
  });
  var data = null;
  try { data = await r.json(); } catch (e) {}
  if (r.ok && data && data.url) { location.href = data.url; }
  else { el("msg").textContent = (data && data.message) || "Something went wrong"; }
}
el("allow").addEventListener("click", function () { answer(true); });
el("deny").addEventListener("click", function () { answer(false); });
</script>
</body></html>`;
}

export function chooseCompanyPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Choose a company</title><style>${STYLE}
.org{display:block;width:100%;text-align:left;margin-top:8px;padding:10px 12px;cursor:pointer}
.org small{display:block;color:#555}
</style></head>
<body>
<h1>Choose a company</h1>
<p>Pick the company this connection will work in. To use another company later, reconnect and choose it here.</p>
<div id="list"></div>
<p id="msg"></p>
<script>
var q = location.search.slice(1);
function el(id) { return document.getElementById(id); }
async function api(path, body) {
  var r = await fetch("/api/auth" + path, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  var data = null;
  try { data = await r.json(); } catch (e) {}
  return { ok: r.ok, data: data };
}
async function choose(orgId) {
  el("msg").textContent = "";
  var set = await api("/organization/set-active", { organizationId: orgId });
  if (!set.ok) { el("msg").textContent = (set.data && set.data.message) || "Could not select company"; return; }
  var go = await api("/oauth2/continue", { postLogin: true, oauth_query: q });
  if (go.ok && go.data && go.data.url) { location.href = go.data.url; }
  else { el("msg").textContent = (go.data && go.data.message) || "Could not continue"; }
}
async function load() {
  var res = await api("/organization/list");
  if (!res.ok) { el("msg").textContent = (res.data && res.data.message) || "Could not load companies"; return; }
  var list = res.data || [];
  var box = el("list");
  box.textContent = "";
  if (list.length === 0) {
    var b = document.createElement("button");
    b.textContent = "Create a personal company";
    b.addEventListener("click", async function () {
      var created = await api("/organization/create", {
        name: "Personal",
        slug: "personal-" + crypto.randomUUID()
      });
      if (!created.ok) { el("msg").textContent = (created.data && created.data.message) || "Could not create company"; return; }
      await choose(created.data.id);
    });
    box.appendChild(b);
    return;
  }
  list.forEach(function (org) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "org";
    btn.textContent = org.name;
    var small = document.createElement("small");
    small.textContent = org.id;
    btn.appendChild(small);
    btn.addEventListener("click", function () { choose(org.id); });
    box.appendChild(btn);
  });
}
load();
</script>
</body></html>`;
}

export function acceptInvitationPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Accept invitation</title><style>${STYLE}</style></head>
<body>
<h1>Accept invitation</h1>
<p>This server sends no email. You can accept only while signed in with the verified email address this invitation was sent to.</p>
<dl id="details" hidden>
  <dt>Company</dt><dd id="org"></dd>
  <dt>Invited email</dt><dd id="email"></dd>
  <dt>Role</dt><dd id="role"></dd>
  <dt>Expires</dt><dd id="expires"></dd>
</dl>
<button id="accept" type="button" hidden>Accept invitation</button>
<p id="needSignIn" hidden><a id="signin" href="/sign-in">Sign in</a> to continue.</p>
<p id="msg"></p>
<script>
var id = new URLSearchParams(location.search).get("id") || "";
function el(id) { return document.getElementById(id); }
function showSignIn() {
  el("signin").href = "/sign-in#next=" + encodeURIComponent(location.pathname + location.search);
  el("needSignIn").hidden = false;
}
async function load() {
  if (!id) { el("msg").textContent = "This link has no invitation id."; return; }
  var r = await fetch("/api/invitation?id=" + encodeURIComponent(id));
  var data = null;
  try { data = await r.json(); } catch (e) {}
  if (!r.ok) {
    el("msg").textContent = (data && data.error) || "Could not load this invitation.";
    if (data && data.signIn) showSignIn();
    return;
  }
  var inv = data.invitation;
  el("org").textContent = inv.organizationName;
  el("email").textContent = inv.email;
  el("role").textContent = inv.role;
  el("expires").textContent = inv.expiresAt;
  el("details").hidden = false;
  el("accept").hidden = false;
}
el("accept").addEventListener("click", async function () {
  el("msg").textContent = "";
  el("accept").disabled = true;
  var r = await fetch("/api/invitation/accept", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: id })
  });
  var data = null;
  try { data = await r.json(); } catch (e) {}
  if (r.ok && data && data.ok) {
    el("details").hidden = true;
    el("accept").hidden = true;
    el("msg").textContent = "You joined " + data.organizationName + ". Close this page, then reconnect in your AI app and choose this company.";
    return;
  }
  el("msg").textContent = (data && data.error) || "Could not accept this invitation.";
  if (data && data.signIn) showSignIn();
  el("accept").disabled = false;
});
load();
</script>
</body></html>`;
}