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

    // Canlı aktif kullanıcıları hesapla (Son 15 dakika içinde gezinen tekil kişiler)
    const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: liveEvents } = await supabase
      .from("site_analytics_events")
      .select("visitor_id")
      .gte("created_at", fifteenMinAgo);

    const activeVisitors = new Set((liveEvents || []).map((e) => e.visitor_id)).size;

    return NextResponse.json({
      analytics: {
        ...data,
        active_visitors: activeVisitors,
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
