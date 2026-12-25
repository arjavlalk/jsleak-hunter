import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

const UPSTREAM_BASE = (
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000"
).replace(/\/$/, "");

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  }

  const { path } = await context.params;
  const targetPath = path.join("/");
  const search = req.nextUrl.search;
  const upstreamUrl = `${UPSTREAM_BASE}/api/v1/${targetPath}${search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) {
    headers.set("content-type", contentType);
  }
  const apiKey = process.env.JSLEAK_API_KEY;
  if (apiKey) {
    headers.set("x-api-key", apiKey);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const upstreamRes = await fetch(upstreamUrl, {
    method: req.method,
    headers,
    body,
    cache: "no-store",
  });

  const resHeaders = new Headers();
  const upstreamType = upstreamRes.headers.get("content-type");
  if (upstreamType) resHeaders.set("content-type", upstreamType);
  const disposition = upstreamRes.headers.get("content-disposition");
  if (disposition) resHeaders.set("content-disposition", disposition);
  const csp = upstreamRes.headers.get("content-security-policy");
  if (csp) resHeaders.set("content-security-policy", csp);

  if (upstreamRes.status === 204 || upstreamRes.status === 304) {
    return new NextResponse(null, {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  }

  const resBody = await upstreamRes.arrayBuffer();
  return new NextResponse(resBody, {
    status: upstreamRes.status,
    headers: resHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const DELETE = proxyRequest;
