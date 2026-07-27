import { NextResponse } from "next/server";
import { cloudConfigured } from "../../lib/config";
import { createAuthenticatedSupabaseClient } from "../../lib/supabase-server";

export const runtime = "nodejs";

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET() {
  if (!cloudConfigured) return NextResponse.json({ error: "Cloud storage is not configured" }, { status: 503 });
  const context = await createAuthenticatedSupabaseClient();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { client, userId } = context;
  const [{ data: profile }, { data: canvas }] = await Promise.all([
    client.from("profiles").select("monthly_wants_budget_minor").eq("user_id", userId).maybeSingle(),
    client.from("canvases").select("id,share_enabled,share_token").eq("owner_id", userId).maybeSingle(),
  ]);
  if (!canvas) return NextResponse.json({ budgetMinor: profile?.monthly_wants_budget_minor ?? null, items: [], shareEnabled: false, shareToken: null });
  const { data: rows, error } = await client.from("canvas_items").select("id,price_minor,currency,x,y,size,rotation,z_index,catalog_objects(id,canonical_name,brand,image_url,alt_text)").eq("canvas_id", canvas.id).order("z_index");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const budget = profile?.monthly_wants_budget_minor ?? null;
  const items = (rows ?? []).map((row) => {
    const catalogValue = row.catalog_objects as unknown;
    const catalog = (Array.isArray(catalogValue) ? catalogValue[0] : catalogValue) as { id: string; canonical_name: string; brand: string; image_url: string; alt_text: string };
    return { id: row.id, image: catalog.image_url, alt: catalog.alt_text, name: catalog.canonical_name, brand: catalog.brand, days: budget ? Math.max(1, Math.ceil(row.price_minor * 30 / budget)) : 1, priceMinor: row.price_minor, x: Number(row.x), y: Number(row.y), size: row.size, rotate: Number(row.rotation), zIndex: row.z_index };
  });
  return NextResponse.json({ budgetMinor: budget, items, shareEnabled: canvas.share_enabled, shareToken: canvas.share_token });
}

export async function POST(request: Request) {
  if (!cloudConfigured) return NextResponse.json({ error: "Cloud storage is not configured" }, { status: 503 });
  const context = await createAuthenticatedSupabaseClient();
  if (!context) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { client, userId } = context;
  const body = await request.json() as Record<string, unknown>;
  const type = body.type;

  if (type === "onboard") {
    const budgetMinor = Number(body.budgetMinor);
    if (!Number.isSafeInteger(budgetMinor) || budgetMinor < 10_000) return badRequest("Invalid budget");
    const { error } = await client.from("profiles").upsert({ user_id: userId, monthly_wants_budget_minor: budgetMinor, currency: "INR", onboarding_complete: true }, { onConflict: "user_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await client.from("canvases").upsert({ owner_id: userId, title: "My materialism" }, { onConflict: "owner_id", ignoreDuplicates: true });
    return NextResponse.json({ ok: true });
  }

  const { data: canvas } = await client.from("canvases").select("id").eq("owner_id", userId).maybeSingle();
  if (!canvas) return badRequest("Complete onboarding first");

  if (type === "add") {
    const object = body.object as Record<string, unknown> | undefined;
    if (!object || typeof object.id !== "string" || typeof object.name !== "string" || typeof object.image !== "string") return badRequest("Invalid object");
    const itemId = object.id;
    const canonicalId = itemId.split("--")[0];
    let imageUrl = String(object.image);
    const isCustom = imageUrl.startsWith("data:image/");
    if (isCustom) {
      const match = imageUrl.match(/^data:image\/(?:webp|png|jpeg);base64,(.+)$/);
      if (!match) return badRequest("Invalid image data");
      const bytes = Buffer.from(match[1], "base64");
      if (bytes.byteLength > 8 * 1024 * 1024) return badRequest("Image is too large");
      const path = `${userId}/${canonicalId}.webp`;
      const { error: uploadError } = await client.storage.from("object-images").upload(path, bytes, { contentType: "image/webp", upsert: true });
      if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });
      imageUrl = client.storage.from("object-images").getPublicUrl(path).data.publicUrl;
    }
    const { error: catalogError } = await client.from("catalog_objects").upsert({ id: canonicalId, canonical_name: object.name, brand: object.brand, image_url: imageUrl, alt_text: object.alt, creator_id: isCustom ? userId : null, approval_status: isCustom ? "pending" : "approved" }, { onConflict: "id" });
    if (catalogError) return NextResponse.json({ error: catalogError.message }, { status: 500 });
    const { error } = await client.from("canvas_items").insert({ id: itemId, canvas_id: canvas.id, catalog_object_id: canonicalId, price_minor: object.priceMinor, currency: "INR", x: object.x, y: object.y, size: object.size, rotation: object.rotate, z_index: object.zIndex ?? 1 });
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true, imageUrl });
  }

  if (type === "move") {
    const object = body.object as Record<string, unknown> | undefined;
    if (!object || typeof object.id !== "string") return badRequest("Invalid object");
    const { error } = await client.from("canvas_items").update({ x: object.x, y: object.y, size: object.size, rotation: object.rotate, z_index: object.zIndex }).eq("id", object.id).eq("canvas_id", canvas.id);
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
  }

  if (type === "delete") {
    const { error } = await client.from("canvas_items").delete().eq("id", String(body.id)).eq("canvas_id", canvas.id);
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
  }

  if (type === "share") {
    const shareToken = String(body.shareToken ?? "");
    if (!/^[a-z0-9]{30,80}$/.test(shareToken)) return badRequest("Invalid share token");
    const { error } = await client.from("canvases").update({ share_enabled: Boolean(body.shareEnabled), share_token: shareToken }).eq("id", canvas.id);
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
  }

  return badRequest("Unknown action");
}
