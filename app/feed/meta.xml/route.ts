import { buildMetaFeed } from "@/modules/feed/meta";

export const dynamic = "force-dynamic";

export async function GET() {
  const xml = await buildMetaFeed();
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}