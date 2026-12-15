/**
 * Cloudflare Worker: Vanity Subdomain → Passport Redirect
 *
 * Routes *.axiomid.app to axiomid.app/passport/[subdomain]
 * Example: amrikyy.axiomid.app → axiomid.app/passport/amrikyy
 * Apex domain (axiomid.app/*) passes through to Vercel origin.
 */

const PASSPORT_BASE = "https://axiomid.app/passport";
const VALID_SUBDOMAIN = /^[a-z0-9][a-z0-9-]{2,29}$/;

// Real proxied apps — must reach origin, never redirect.
// Source of truth: pai-docs/docs/protocols/edge-deployment.md (subdomain registry).
const PASSTHROUGH_SUBDOMAINS = new Set([
  // Consumer products & live Vercel apps
  "www", "gspace", "pai", "eve", "reset", "site", "agency", "trade", "travel", "card", "camera",
  // Protocol & infrastructure services backed by dedicated origins/workers
  "docs", "openid", "api", "aip", "auth", "earn", "ppp", "mcp",
  "memory", "skills", "agdp", "mail", "harness", "learn", "index",
  "node", "piverify", "signaling",
]);

const SUBDOMAIN_REDIRECTS: Record<string, string> = {
  "pai-docs": "https://docs.axiomid.app",
  "pai-website": "https://axiomid.app",
  "jobs": "https://earn.axiomid.app",
  "email": "https://mail.axiomid.app",
  "verifier": "https://piverify.axiomid.app",
  "verify": "https://piverify.axiomid.app",
};

const RESERVED_SUBDOMAINS = new Set([
  "dashboard", "app", "status", "admin", "dev", "blog",
  "ftp", "ns1", "ns2", "smtp", "pop", "imap", "cdn", "assets",
  "static", "build", "hub", "testnet", "send", "discover", "agent",
  "dev-portal", "deploy", "connect", "pay", "youtube", "facebook",
  "twitter", "images", "video", "truth", "horizon", "scope",
]);

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const worker = {
  async fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },
};

async function handleRequest(request: Request): Promise<Response> {
  const upgradeHeader = request.headers.get("Upgrade");
  if (upgradeHeader?.toLowerCase() === "websocket") {
    return fetch(request);
  }

  const url = new URL(request.url);
  const hostname = url.hostname;

  // Pass-through apex domain (axiomid.app) directly to origin (Vercel)
  if (hostname === "axiomid.app") {
    return fetch(request);
  }

  const parts = hostname.split(".");
  if (parts.length !== 3 || parts[1] !== "axiomid" || parts[2] !== "app") {
    // Non-matching subdomain: pass through to origin
    return fetch(request);
  }

  const subdomain = parts[0].toLowerCase();

  // Real proxied apps must reach their origin (Vercel/Workers) untouched —
  // including CORS preflight OPTIONS requests with POST/Authorization headers.
  if (PASSTHROUGH_SUBDOMAINS.has(subdomain)) {
    return fetch(request);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (Object.prototype.hasOwnProperty.call(SUBDOMAIN_REDIRECTS, subdomain)) {
    const aliasTarget = SUBDOMAIN_REDIRECTS[subdomain];
    const redirectUrl = new URL(aliasTarget);
    redirectUrl.pathname = url.pathname;
    redirectUrl.search = url.search;
    return new Response(null, {
      status: 301,
      headers: { Location: redirectUrl.toString(), ...CORS_HEADERS },
    });
  }

  if (RESERVED_SUBDOMAINS.has(subdomain)) {
    return new Response(null, {
      status: 301,
      headers: { Location: "https://axiomid.app", ...CORS_HEADERS },
    });
  }

  if (!VALID_SUBDOMAIN.test(subdomain)) {
    return new Response("Invalid subdomain", { status: 400, headers: CORS_HEADERS });
  }

  return new Response(null, {
    status: 301,
    headers: { Location: `${PASSPORT_BASE}/${subdomain}`, ...CORS_HEADERS },
  });
}

export default worker;
