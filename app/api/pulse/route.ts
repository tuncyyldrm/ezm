import { handleAnalyticsIngest } from "@/lib/analytics-ingest";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleAnalyticsIngest(request);
}
