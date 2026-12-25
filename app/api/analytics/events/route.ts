import { handleAnalyticsIngest } from "@/lib/analytics-ingest";

export const runtime = "nodejs";

// Eski önbellekli istemciler için geriye dönük uyumluluk
export async function POST(request: Request) {
  return handleAnalyticsIngest(request);
}
