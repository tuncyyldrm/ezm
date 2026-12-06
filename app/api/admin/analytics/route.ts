import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function getServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase service-role yapılandırması eksik.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Supabase oturum yapılandırması eksik." }, { status: 500 });
  }

  // Admin yetki kontrolü
  const cookieStore = await cookies();
  const authClient = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values) => values.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
    },
  });

  const { data: auth, error: authError } = await authClient.auth.getUser();
  if (authError || !auth.user) {
    return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  }

  const role = auth.user.app_metadata?.role || auth.user.user_metadata?.role;
  if (role !== "admin") {
    return NextResponse.json({ error: "Bu işlem için admin yetkisi gerekir." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "7"; // 'today', 'yesterday', '7', '30', '90'

  const now = new Date();
  let startDate: Date;
  let endDate: Date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (period === "today") {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (period === "yesterday") {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else {
    const days = period === "30" ? 30 : period === "90" ? 90 : 7;
    startDate = new Date(now.getTime() - (days - 1) * 86_400_000);
    startDate.setHours(0, 0, 0, 0);
  }

  try {
    const supabase = getServiceClient();

    // RPC fonksiyonunu çağır
    const { data, error } = await supabase.rpc("get_site_analytics", {
      p_start: startDate.toISOString(),
      p_end: endDate.toISOString(),
    });

    if (error) {
      console.error("[Analytics] RPC hatası:", error);
      return NextResponse.json({ error: "Analiz verileri alınamadı: " + error.message }, { status: 500 });
    }

    // Top pages içerisindeki ürün sayfalarının başlıklarını zenginleştir
    type PageItem = { path: string; views: number; title?: string };
    const rawPages: PageItem[] = (data?.top_pages || []).slice(0, 20);

    const productSkus: string[] = [];
    rawPages.forEach((p) => {
      if (p.path.startsWith("/product/")) {
        const sku = decodeURIComponent(p.path.replace("/product/", ""));
        if (sku) productSkus.push(sku);
      }
    });

    if (productSkus.length > 0) {
      const { data: prods } = await supabase
        .from("products")
        .select("sku, title")
        .in("sku", productSkus);

      const titleMap = new Map((prods || []).map((pr) => [pr.sku.toLowerCase(), pr.title]));

      rawPages.forEach((p) => {
        if (p.path.startsWith("/product/")) {
          const sku = decodeURIComponent(p.path.replace("/product/", ""));
          const title = titleMap.get(sku.toLowerCase());
          if (title) {
            p.title = `${sku} - ${title}`;
          }
        }
      });
    }

    // Canlı aktif kullanıcıları ve son sayfalarını hesapla (Son 15 dakika)
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const [liveRes, waRes, locRes] = await Promise.all([
      supabase
        .from("site_analytics_events")
        .select("visitor_id, path, page_title, device_type, metadata, created_at")
        .gte("created_at", fifteenMinAgo)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("site_analytics_events")
        .select("path, metadata")
        .eq("event_name", "page_leave")
        .contains("metadata", { action: "whatsapp_click" })
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString())
        .limit(1000),
      supabase
        .from("site_analytics_events")
        .select("metadata")
        .eq("event_name", "page_view")
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString())
        .limit(2000),
    ]);

    // 1. Canlı ziyaretçiler (her visitor_id için en son olay)
    const liveMap = new Map<
      string,
      {
        visitor_id: string;
        path: string;
        page_title: string;
        device_type: string;
        ip: string;
        location: string;
        last_seen: string;
      }
    >();

    for (const row of liveRes.data || []) {
      if (liveMap.has(row.visitor_id)) continue;
      const meta = (row.metadata || {}) as Record<string, string>;
      const locParts = [meta.city, meta.country].filter(Boolean);
      liveMap.set(row.visitor_id, {
        visitor_id: row.visitor_id,
        path: row.path,
        page_title: row.page_title || row.path,
        device_type: row.device_type || "desktop",
        ip: meta.ip || "-",
        location: locParts.length ? locParts.join(", ") : "Bilinmiyor",
        last_seen: row.created_at,
      });
    }
    const liveVisitors = Array.from(liveMap.values());

    // 2. WhatsApp tıklama analizi
    const waMap = new Map<string, { path: string; sku: string; count: number }>();
    let whatsappTotal = 0;
    for (const row of waRes.data || []) {
      whatsappTotal++;
      const meta = (row.metadata || {}) as Record<string, string>;
      const sku = meta.sku || "";
      const key = sku || row.path || "/";
      const existing = waMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        waMap.set(key, { path: row.path || "/", sku, count: 1 });
      }
    }
    const whatsappClicks = Array.from(waMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    // 3. Tahmini lokasyon dağılımı
    const locMap = new Map<string, number>();
    for (const row of locRes.data || []) {
      const meta = (row.metadata || {}) as Record<string, string>;
      const locParts = [meta.city, meta.country].filter(Boolean);
      if (locParts.length) {
        const label = locParts.join(", ");
        locMap.set(label, (locMap.get(label) || 0) + 1);
      }
    }
    const locations = Array.from(locMap.entries())
      .map(([name, views]) => ({ name, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    return NextResponse.json({
      analytics: {
        ...data,
        active_visitors: liveVisitors.length,
        live_visitors: liveVisitors,
        whatsapp_total: whatsappTotal,
        whatsapp_clicks: whatsappClicks,
        locations,
        top_pages: rawPages,
      },
      period,
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
    });
  } catch (error) {
    console.error("[Analytics] Sunucu hatası:", error);
    return NextResponse.json({ error: "Analiz servisi hatası." }, { status: 500 });
  }
}
