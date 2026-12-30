// Sign-in aur consent ke pages. Ye sirf HTML hain, koi dynamic text server par nahi judta.
// Browser mein JS URL ki "signed query" (location.search) wapas Better Auth ko bhejti hai,
// taake wo authorization flow wahin se aage chalaye.

const STYLE = `
body{font-family:system-ui,sans-serif;max-width:380px;margin:60px auto;padding:0 16px}
h1{font-size:22px}h2{font-size:16px;margin-top:28px}label{display:block;margin-top:12px;font-size:14px}
input{width:100%;padding:8px;margin-top:4px;box-sizing:border-box}
button{margin-top:16px;padding:10px 14px;cursor:pointer}
.link{background:none;border:none;color:#0645ad;text-decoration:underline;padding:0}
#msg{color:#b00020;margin-top:12px;font-size:14px}
#status{color:#116600;margin-top:12px;font-size:14px}
.note{color:#555;font-size:14px}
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
<h2>Company single sign-on</h2>
<p class="note">If your company uses its own identity provider, sign in with your work email.</p>
<label>Work email <input id="ssoEmail" type="email" autocomplete="email"></label>
<button id="ssoBtn" type="button">Continue with company SSO</button>
<p id="msg"></p>
<p id="status"></p>
<script>
var params = new URLSearchParams(location.search);
// Only forward a signed OAuth query (it carries sig and exp), not unrelated
// query parameters such as an error callback's error_description.
var q = params.get("sig") && params.get("exp") ? location.search.slice(1) : "";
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
  return { ok: r.ok, status: r.status, data: data };
}

var errorCode = params.get("error");
if (errorCode) {
  var errorText = params.get("error_description");
  el("msg").textContent = errorCode === "access_denied"
    ? "Company sign-in was cancelled."
    : "Company sign-in failed" + (errorText ? ": " + errorText.slice(0, 200) : ".");
} else if (params.get("done")) {
  el("status").textContent = "Signed in. You can go back to your app.";
}

el("f").addEventListener("submit", async function (e) {
  e.preventDefault();
  el("msg").textContent = "";
  el("status").textContent = "";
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
  else { el("status").textContent = "Signed in. You can go back to your app."; }
});

el("ssoBtn").addEventListener("click", async function () {
  el("msg").textContent = "";
  el("status").textContent = "";
  var email = el("ssoEmail").value.trim();
  if (!email) { el("msg").textContent = "Enter your work email."; return; }
  var base = location.origin;
  var body = {
    email: email,
    callbackURL: next ? base + next : base + "/sign-in?done=1",
    errorCallbackURL: base + "/sign-in"
  };
  if (q) body.oauth_query = q;
  el("ssoBtn").disabled = true;
  var res = await post("/sign-in/sso", body);
  el("ssoBtn").disabled = false;
  if (!res.ok) {
    var message = res.status === 404
      ? "No company sign-in is set up for this email domain."
      : (res.data && res.data.message) || "Could not start company sign-in.";
    el("msg").textContent = message;
    return;
  }
  if (res.data && res.data.url) { location.href = res.data.url; return; }
  el("msg").textContent = "Could not start company sign-in.";
});
el("ssoEmail").addEventListener("keydown", function (e) {
  if (e.key === "Enter") { e.preventDefault(); el("ssoBtn").click(); }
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

export function ssoSetupPage(): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Company single sign-on</title><style>${STYLE}
.org{display:block;width:100%;text-align:left;margin-top:8px;padding:10px 12px;cursor:pointer}
.org small{display:block;color:#555}
.org.active{outline:2px solid #0645ad}
.note{color:#555;font-size:14px}
</style></head>
<body>
<h1>Company single sign-on</h1>
<p>Link one company's OIDC identity provider so its staff sign in with their company accounts. This page registers the provider for the company selected below; the company comes from your signed-in session.</p>
<section id="signin" hidden>
  <p>Sign in as a company owner or admin first.</p>
  <p><a id="signinLink" href="/sign-in">Sign in</a></p>
</section>
<section id="setup" hidden>
  <p id="who"></p>
  <h2>Company</h2>
  <p id="active"></p>
  <p class="note">If you belong to more than one company, choose the company this provider belongs to.</p>
  <div id="orgs"></div>
  <p id="orgMsg"></p>
  <form id="f" autocomplete="off">
    <label>Provider ID <input id="providerId" required maxlength="64" placeholder="acme-okta" autocapitalize="none" spellcheck="false"></label>
    <label>Issuer URL <input id="issuer" type="url" required maxlength="2048" placeholder="https://idp.example.com/oauth2/default" autocapitalize="none" spellcheck="false"></label>
    <label>Email domain <input id="domain" required maxlength="253" placeholder="example.com" autocapitalize="none" spellcheck="false"></label>
    <label>Client ID <input id="clientId" required maxlength="512" autocapitalize="none" spellcheck="false"></label>
    <label>Client secret <input id="clientSecret" type="password" required maxlength="2048" autocomplete="new-password"></label>
    <p class="note">The client secret is sent only to this server and passed to Better Auth. It is never shown here again.</p>
    <button id="btn" type="submit">Register provider</button>
  </form>
  <p id="msg"></p>
  <section id="done" hidden>
    <h2>Provider registered</h2>
    <p id="doneMsg"></p>
    <dl>
      <dt>Provider ID</dt><dd id="doneProvider"></dd>
      <dt>Callback URL to add at your identity provider</dt><dd id="redirect"></dd>
    </dl>
    <p class="note">In the identity provider, allow this callback URL and grant the openid, email and profile scopes. Staff with this email domain can then sign in through the company SSO option.</p>
    <button id="again" type="button">Register another provider</button>
  </section>
</section>
<script>
var orgs = [];
var activeOrgId = null;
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
function showSignIn() {
  el("setup").hidden = true;
  el("signin").hidden = false;
  el("signinLink").href = "/sign-in#next=" + encodeURIComponent("/sso-setup");
}
function renderOrgs() {
  var box = el("orgs");
  box.textContent = "";
  el("orgMsg").textContent = "";
  var current = null;
  orgs.forEach(function (org) {
    if (org.id === activeOrgId) current = org;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "org" + (org.id === activeOrgId ? " active" : "");
    btn.textContent = org.name;
    var small = document.createElement("small");
    small.textContent = org.id;
    btn.appendChild(small);
    btn.addEventListener("click", function () { chooseOrg(org.id); });
    box.appendChild(btn);
  });
  if (orgs.length === 0) {
    el("orgMsg").textContent = "You are not a member of any company yet.";
    el("active").textContent = "No company selected.";
    el("btn").disabled = true;
    return;
  }
  if (current) {
    el("active").textContent = "Active company: " + current.name + " (" + current.id + ")";
    el("btn").disabled = false;
  } else if (activeOrgId) {
    el("active").textContent = "The active company is no longer in your company list. Choose another company.";
    el("btn").disabled = true;
  } else {
    el("active").textContent = "No company selected. Choose a company first.";
    el("btn").disabled = true;
  }
}
async function chooseOrg(orgId) {
  el("msg").textContent = "";
  el("done").hidden = true;
  el("f").hidden = false;
  var set = await api("/organization/set-active", { organizationId: orgId });
  if (!set.ok) {
    el("msg").textContent = (set.data && set.data.message) || "Could not select company";
    return;
  }
  await load();
}
async function load() {
  var s = await fetch("/api/auth/get-session");
  var data = null;
  try { data = await s.json(); } catch (e) {}
  if (!s.ok || !data || !data.session || !data.user) {
    showSignIn();
    return;
  }
  el("signin").hidden = true;
  el("setup").hidden = false;
  el("who").textContent = "Signed in as " + (data.user.email || data.user.name || "user") + ".";
  activeOrgId = data.session.activeOrganizationId || null;
  var res = await api("/organization/list");
  if (!res.ok) {
    el("msg").textContent = (res.data && res.data.message) || "Could not load companies";
    return;
  }
  orgs = res.data || [];
  renderOrgs();
}
el("f").addEventListener("submit", async function (e) {
  e.preventDefault();
  el("msg").textContent = "";
  var body = {
    providerId: el("providerId").value.trim(),
    issuer: el("issuer").value.trim(),
    domain: el("domain").value.trim(),
    clientId: el("clientId").value.trim(),
    clientSecret: el("clientSecret").value
  };
  el("btn").disabled = true;
  var r = await fetch("/api/sso/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  var data = null;
  try { data = await r.json(); } catch (e) {}
  if (r.ok && data && data.ok) {
    el("clientSecret").value = "";
    el("f").hidden = true;
    el("doneProvider").textContent = data.providerId;
    el("redirect").textContent = data.redirectURI;
    el("doneMsg").textContent = "This company now has an SSO provider for " + data.domain + ".";
    el("done").hidden = false;
    el("btn").disabled = false;
    return;
  }
  el("msg").textContent = (data && data.error) || "Could not register the identity provider.";
  if (data && data.signIn) showSignIn();
  el("btn").disabled = false;
});
el("again").addEventListener("click", function () {
  el("done").hidden = true;
  el("f").hidden = false;
  el("f").reset();
  el("msg").textContent = "";
});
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