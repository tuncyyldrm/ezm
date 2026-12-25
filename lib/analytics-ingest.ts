import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const BOT_PATTERN =
  /bot|crawler|spider|crawling|preview|headless|phantom|crawl|fetcher|lighthouse|mediapartners|slurp/i;
const EVENT_NAMES = new Set(["page_view", "search", "page_leave"]);
const DEVICE_TYPES = new Set(["mobile", "tablet", "desktop"]);

const regionDisplayNames = new Intl.DisplayNames(["tr"], { type: "region" });

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 45);
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 45);
  const cfIp = request.headers.get("cf-connecting-ip");
  return cfIp ? cfIp.trim().slice(0, 45) : "";
}

function normalizeCountry(country: string): string {
  const trimmed = country.trim();
  if (!trimmed) return "";
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    try {
      return (regionDisplayNames.of(trimmed.toUpperCase()) || trimmed).slice(0, 40);
    } catch {
      return trimmed.slice(0, 40);
    }
  }
  if (/^turkey$/i.test(trimmed)) return "Türkiye";
  return trimmed.slice(0, 40);
}

function getHeaderLocation(request: Request): { country: string; city: string } {
  const rawCountry =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "";
  let city = (request.headers.get("x-vercel-ip-city") || "").trim();
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      // olduğu gibi bırak
    }
  }
  const country = normalizeCountry(rawCountry === "XX" ? "" : rawCountry);
  return { country, city: city.slice(0, 60) };
}

// Sunucu tarafı bellek içi IP -> Konum önbelleği (başarısız sorguları da kısa süre önbellekler)
const geoCache = new Map<string, { country: string; city: string; expiresAt: number }>();

// Sunucu tarafı hafif rate-limit (IP başına dakikada en fazla 60 olay)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_EVENTS = 60;

function isRateLimited(ip: string): boolean {
  if (!ip) return false;
  const now = Date.now();
  if (rateLimitMap.size > 2000) {
    for (const [key, entry] of rateLimitMap.entries()) {
      if (entry.resetAt <= now) rateLimitMap.delete(key);
    }
    if (rateLimitMap.size > 2000) rateLimitMap.clear();
  }
  const existing = rateLimitMap.get(ip);
  if (!existing || existing.resetAt <= now) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  existing.count += 1;
  return existing.count > RATE_LIMIT_MAX_EVENTS;
}

async function resolveIpLocation(
  request: Request,
  ip: string
): Promise<{ country: string; city: string }> {
  const headerLoc = getHeaderLocation(request);
  if (headerLoc.country && headerLoc.city) {
    return headerLoc;
  }

  if (
    !ip ||
    ip === "::1" ||
    ip.startsWith("127.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.")
  ) {
    return headerLoc;
  }

  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      country: headerLoc.country || cached.country,
      city: headerLoc.city || cached.city,
    };
  }

  try {
    const res = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?lang=tr`,
      { signal: AbortSignal.timeout(1200) }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        country?: string;
        city?: string;
      };
      if (data.success) {
        const result = {
          country: normalizeCountry(data.country || ""),
          city: (data.city || "").trim().slice(0, 60),
        };
        if (geoCache.size > 1000) geoCache.clear();
        geoCache.set(ip, { ...result, expiresAt: Date.now() + 6 * 3600 * 1000 });
        return {
          country: headerLoc.country || result.country,
          city: headerLoc.city || result.city,
        };
      }
    }
  } catch {
    // Zaman aşımı veya ağ hatasında isteği yavaşlatma
  }

  // Başarısız sorguyu 10 dakika önbellekle ki rate-limit durumunda her istek beklemesin
  if (geoCache.size > 1000) geoCache.clear();
  geoCache.set(ip, {
    country: headerLoc.country,
    city: headerLoc.city,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  return headerLoc;
}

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

function getReferrerHost(value: string | null, siteOrigin: string): string {
  if (!value) return "";
  try {
    const referrer = new URL(value);
    return referrer.origin === siteOrigin
      ? ""
      : referrer.hostname.replace(/^www\./i, "").slice(0, 100);
  } catch {
    return "";
  }
}

export async function handleAnalyticsIngest(request: Request) {
  const userAgent = request.headers.get("user-agent") || "";
  if (BOT_PATTERN.test(userAgent)) {
    return NextResponse.json(
      { status: "ignored_bot" },
      { status: 202, headers: { "Cache-Control": "no-store" } }
    );
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { error: "Çok fazla istek gönderildi." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
    if (!bodyText || bodyText.length > 4096) {
      return NextResponse.json({ error: "Geçersiz istek boyutu." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "İstek okunamadı." }, { status: 400 });
  }

  let input: {
    eventName?: string;
    path?: string;
    pageTitle?: string;
    uid?: string;
    sid?: string;
    deviceType?: string;
    referrer?: string;
    term?: string;
    resultCount?: number;
    action?: string;
    sku?: string;
    label?: string;
  };

  try {
    input = JSON.parse(bodyText);
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON verisi." }, { status: 400 });
  }

  const { eventName, path, uid, sid, deviceType } = input;

  if (!eventName || !EVENT_NAMES.has(eventName)) {
    return NextResponse.json(
      { status: "ignored_event" },
      { status: 202, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (
    !path ||
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("/admin") ||
    path.startsWith("/api") ||
    path === "/login"
  ) {
    return NextResponse.json(
      { status: "ignored_path" },
      { status: 202, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cleanVisitorId =
    typeof uid === "string" ? uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) : "";
  const cleanSessionId =
    typeof sid === "string" ? sid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) : "";
  const cleanDevice =
    typeof deviceType === "string" && DEVICE_TYPES.has(deviceType) ? deviceType : "desktop";

  if (!cleanVisitorId || !cleanSessionId) {
    return NextResponse.json({ error: "Geçersiz kimlik parametreleri." }, { status: 400 });
  }

  const siteOrigin = new URL(request.url).origin;
  const referrerHost = getReferrerHost(
    input.referrer || request.headers.get("referer"),
    siteOrigin
  );
  const pageTitle =
    typeof input.pageTitle === "string" ? input.pageTitle.trim().slice(0, 160) : "";

  const metadata: Record<string, string | number> = {};
  const { country, city } = await resolveIpLocation(request, clientIp);
  if (clientIp) metadata.ip = clientIp;
  if (country) metadata.country = country;
  if (city) metadata.city = city;

  if (eventName === "search" && typeof input.term === "string") {
    const cleanTerm = input.term.trim().slice(0, 80);
    if (cleanTerm) {
      metadata.term = cleanTerm;
      if (typeof input.resultCount === "number" && Number.isFinite(input.resultCount)) {
        metadata.result_count = Math.max(0, Math.min(input.resultCount, 10000));
      }
    }
  } else if (eventName === "page_leave" && input.action === "whatsapp_click") {
    metadata.action = "whatsapp_click";
    if (typeof input.sku === "string" && input.sku.trim()) {
      metadata.sku = input.sku.trim().slice(0, 80);
    }
    if (typeof input.label === "string" && input.label.trim()) {
      metadata.label = input.label.trim().slice(0, 80);
    }
  }

  try {
    const supabase = getServiceClient();

    const { error: insertError } = await supabase.from("site_analytics_events").insert({
      event_name: eventName,
      path: path.slice(0, 500),
      page_title: pageTitle,
      visitor_id: cleanVisitorId,
      session_id: cleanSessionId,
      device_type: cleanDevice,
      referrer_host: referrerHost,
      metadata,
    });

    if (insertError) {
      console.error("[Analytics] Olay kaydedilemedi:", insertError.message);
      return NextResponse.json({ error: "Kayıt yapılamadı." }, { status: 500 });
    }

    // Kota Güvenlik Sigortası: Her 50 istekten 1'inde 60 günden eski kayıtları otomatik temizle
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 60 * 86_400_000).toISOString();
      void (async () => {
        try {
          await supabase.from("site_analytics_events").delete().lt("created_at", cutoff);
        } catch {
          // sessizce geç
        }
      })();
    }

    return NextResponse.json(
      { status: "recorded" },
      { status: 202, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[Analytics] Sunucu hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası." }, { status: 500 });
  }
}
