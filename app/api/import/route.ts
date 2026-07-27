import { auth } from "@clerk/nextjs/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { clerkConfigured } from "../../lib/config";

export const runtime = "nodejs";
const recentRequests = new Map<string, number[]>();

function privateAddress(address: string) {
  if (address === "::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80:")) return true;
  const parts = address.split(".").map(Number);
  return parts.length === 4 && (parts[0] === 10 || parts[0] === 127 || parts[0] === 0 || (parts[0] === 169 && parts[1] === 254) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || (parts[0] === 192 && parts[1] === 168));
}

async function safeUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links are supported");
  if (url.username || url.password || url.port) throw new Error("This link is not supported");
  if (url.hostname === "localhost" || url.hostname.endsWith(".local")) throw new Error("Local addresses are not supported");
  const addresses = isIP(url.hostname) ? [{ address: url.hostname }] : await lookup(url.hostname, { all: true });
  if (addresses.some((entry) => privateAddress(entry.address))) throw new Error("Private network addresses are not supported");
  return url;
}

async function safeFetch(start: URL, accept: string) {
  let current = start;
  for (let redirect = 0; redirect < 4; redirect += 1) {
    await safeUrl(current.href);
    const response = await fetch(current, { redirect: "manual", headers: { accept, "user-agent": "MaterialismBot/1.0 (+product preview)" }, signal: AbortSignal.timeout(8000) });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("The product site returned an invalid redirect");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok) throw new Error("The product page could not be opened");
    return response;
  }
  throw new Error("Too many redirects");
}

function metadata(html: string) {
  const values = new Map<string, string>();
  for (const tag of html.match(/<meta\s+[^>]*>/gi) ?? []) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)) attributes.set(match[1].toLowerCase(), match[2]);
    const key = attributes.get("property") ?? attributes.get("name");
    const content = attributes.get("content");
    if (key && content) values.set(key.toLowerCase(), content);
  }
  return values;
}

export async function POST(request: Request) {
  let userId = "local-preview";
  if (clerkConfigured) {
    const session = await auth();
    if (!session.userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    userId = session.userId;
  }
  const now = Date.now();
  const attempts = (recentRequests.get(userId) ?? []).filter((time) => now - time < 60_000);
  if (attempts.length >= 8) return NextResponse.json({ error: "Please wait before importing another link." }, { status: 429 });
  recentRequests.set(userId, [...attempts, now]);
  try {
    const body = await request.json() as { url?: string };
    const productUrl = await safeUrl(body.url ?? "");
    const pageResponse = await safeFetch(productUrl, "text/html");
    if (!(pageResponse.headers.get("content-type") ?? "").includes("text/html")) throw new Error("That link is not a product page");
    const pageBytes = await pageResponse.arrayBuffer();
    if (pageBytes.byteLength > 2 * 1024 * 1024) throw new Error("The product page is too large to inspect");
    const html = new TextDecoder().decode(pageBytes);
    const values = metadata(html);
    const title = values.get("og:title") ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "";
    const imageValue = values.get("og:image") ?? values.get("twitter:image");
    if (!imageValue) throw new Error("No product image was found. Upload an image instead.");
    const imageUrl = await safeUrl(new URL(imageValue, productUrl).href);
    const imageResponse = await safeFetch(imageUrl, "image/jpeg,image/png,image/webp");
    const contentType = (imageResponse.headers.get("content-type") ?? "").split(";")[0];
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) throw new Error("The product preview is not a supported image");
    const imageBytes = await imageResponse.arrayBuffer();
    if (imageBytes.byteLength > 8 * 1024 * 1024) throw new Error("The product image is larger than 8 MB");
    return NextResponse.json({ title: title.replace(/\s+/g, " ").trim().slice(0, 120), brand: values.get("og:site_name")?.slice(0, 80) ?? productUrl.hostname.replace(/^www\./, ""), imageDataUrl: `data:${contentType};base64,${Buffer.from(imageBytes).toString("base64")}` });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Could not import this product" }, { status: 400 });
  }
}
