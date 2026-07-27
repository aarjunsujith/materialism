import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CanvasWorkspace } from "../canvas-workspace";
import { cloudConfigured } from "../lib/config";

export const dynamic = "force-dynamic";

export default async function PersonalCanvasPage() {
  if (cloudConfigured) {
    const session = await auth();
    if (!session.userId) redirect("/?create=1");
  }
  return <CanvasWorkspace cloudEnabled={cloudConfigured} />;
}
