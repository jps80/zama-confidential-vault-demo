// Same-origin proxy to the Zama relayer, as in the SDK's official examples (v3.9.2).
// On Sepolia the public relayer needs no API key; the proxy keeps the browser talking to
// one origin and is where a mainnet API key would be added server-side.
import type { NextRequest } from "next/server";

const UPSTREAM = (process.env.SEPOLIA_RELAYER_URL || "https://relayer.testnet.zama.org").replace(
  /\/$/,
  "",
);
const API_KEY = process.env.SEPOLIA_RELAYER_API_KEY || undefined;

// Only the routes the SDK's web() relayer calls. Anything else is rejected.
const ALLOWED_ROUTES = new Set([
  "v2/keyurl",
  "v2/input-proof",
  "v2/public-decrypt",
  "v2/user-decrypt",
  "v2/delegated-user-decrypt",
  "v3/user-decrypt",
]);
// Async calls answer 202 with a job id, which the SDK then polls at `<route>/<id>`.
const JOB_ID = /^[a-zA-Z0-9_-]+$/;

function routeAllowed(path: string[]): boolean {
  const [version, route, jobId, ...rest] = path;
  if (rest.length > 0 || !ALLOWED_ROUTES.has(`${version}/${route}`)) return false;
  return jobId === undefined || JOB_ID.test(jobId);
}

// Forward only what the relayer needs: never cookies or Authorization headers.
function forwardHeaders(incoming: Headers): Headers {
  const out = new Headers();
  for (const [key, value] of incoming) {
    const name = key.toLowerCase();
    if (["content-type", "accept", "content-length"].includes(name) || name.startsWith("x-zama-sdk-")) {
      out.set(key, value);
    }
  }
  if (API_KEY) out.set("x-api-key", API_KEY);
  return out;
}

// Node's fetch decompresses bodies, so content-encoding/length must not be forwarded back.
const RESPONSE_DROP = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

// Stops other sites from using this deployment's relayer from their users' browsers.
function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || req.headers.get("host");
  return URL.canParse(origin) && new URL(origin).host === host;
}

async function proxy(req: NextRequest, path: string[]) {
  if (!originAllowed(req)) return Response.json({ error: "Origin not allowed" }, { status: 403 });
  if (!routeAllowed(path)) return Response.json({ error: "Unknown relayer route" }, { status: 404 });

  const url = new URL(path.join("/"), UPSTREAM + "/");
  url.search = req.nextUrl.search;

  let resp: Response;
  try {
    resp = await fetch(url, {
      method: req.method,
      headers: forwardHeaders(req.headers),
      body: req.method === "GET" ? undefined : req.body,
      signal: AbortSignal.timeout(30_000),
      // @ts-expect-error -- Node fetch needs duplex for streamed request bodies
      duplex: "half",
    });
  } catch (err) {
    // Bodies are never logged: they carry user addresses and handles.
    console.error("[relayer-proxy]", path.join("/"), err);
    return Response.json({ error: "Relayer unreachable" }, { status: 503 });
  }

  const headers = new Headers();
  for (const [key, value] of resp.headers) {
    if (!RESPONSE_DROP.has(key.toLowerCase())) headers.set(key, value);
  }
  return new Response(resp.body, { status: resp.status, headers });
}

type Context = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, { params }: Context) {
  return proxy(req, (await params).path);
}

export async function POST(req: NextRequest, { params }: Context) {
  return proxy(req, (await params).path);
}
