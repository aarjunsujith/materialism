import { notFound } from "next/navigation";
import { CanvasWorkspace } from "../../canvas-workspace";

export const dynamic = "force-dynamic";

export default async function SharedCanvasPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const response = await fetch(`${origin}/api/share/${token}`, { cache: "no-store" });
  if (!response.ok) notFound();
  return <CanvasWorkspace cloudEnabled={false} readOnly sharedState={await response.json()} />;
}
