import { NextResponse } from "next/server";
import { createServiceSupabaseClient } from "../../../lib/supabase-server";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-z0-9]{30,80}$/.test(token)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const client = createServiceSupabaseClient();
  if (!client) return NextResponse.json({ error: "Sharing is not configured" }, { status: 503 });
  const { data: canvas } = await client.from("canvases").select("id,owner_id").eq("share_token", token).eq("share_enabled", true).maybeSingle();
  if (!canvas) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [{ data: profile }, { data: rows }] = await Promise.all([
    client.from("profiles").select("monthly_wants_budget_minor").eq("user_id", canvas.owner_id).single(),
    client.from("canvas_items").select("id,price_minor,x,y,size,rotation,z_index,catalog_objects(canonical_name,brand,image_url,alt_text)").eq("canvas_id", canvas.id),
  ]);
  const budget = profile?.monthly_wants_budget_minor ?? 1;
  const items = (rows ?? []).map((row) => {
    const catalogValue = row.catalog_objects as unknown;
    const catalog = (Array.isArray(catalogValue) ? catalogValue[0] : catalogValue) as { canonical_name: string; brand: string; image_url: string; alt_text: string };
    return { id: row.id, image: catalog.image_url, alt: catalog.alt_text, name: catalog.canonical_name, brand: catalog.brand, days: Math.max(1, Math.ceil(row.price_minor * 30 / budget)), x: Number(row.x), y: Number(row.y), size: row.size, rotate: Number(row.rotation), zIndex: row.z_index };
  });
  return NextResponse.json({ budgetMinor: null, items, shareEnabled: true, shareToken: null });
}
