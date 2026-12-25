"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

type LiveVisitor = {
  visitor_id: string;
  path: string;
  page_title: string;
  device_type: string;
  ip: string;
  location: string;
  last_seen: string;
};

type AnalyticsReport = {
  active_visitors?: number;
  live_visitors?: LiveVisitor[];
  whatsapp_total?: number;
  whatsapp_clicks?: Array<{ path: string; sku: string; count: number }>;
  locations?: Array<{ name: string; views: number }>;
  totals: { views: number; visitors: number; sessions: number };
  daily: Array<{ date: string; views: number }>;
  top_pages: Array<{ path: string; views: number; title?: string }>;
  devices: Array<{ device: string; views: number }>;
  referrers: Array<{ source: string; views: number }>;
  searches: Array<{ term: string; count: number }>;
};

const numberFormat = new Intl.NumberFormat("tr-TR");
const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function RankingCard({
  title,
  icon,
  items,
  emptyText,
  isLink = false,
}: {
  title: string;
  icon: string;
  items: Array<{ label: string; value: number; subLabel?: string; href?: string }>;
  emptyText: string;
  isLink?: boolean;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <span>{icon}</span> {title}
        </h2>
        <span className="text-xs font-semibold text-slate-400">{items.length} kayıt</span>
      </div>

      {items.length ? (
        <ol className="space-y-4">
          {items.map((item, idx) => {
            const percent = Math.round((item.value / max) * 100);
            return (
              <li key={`${item.label}-${idx}`} className="group">
                <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex-1 truncate">
                    {isLink && item.href ? (
                      <Link
                        href={item.href}
                        target="_blank"
                        className="font-medium text-slate-700 hover:text-indigo-600 transition-colors flex items-center gap-1 truncate"
                        title={item.subLabel || item.label}
                      >
                        <span className="truncate">{item.subLabel || item.label}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">↗</span>
                      </Link>
                    ) : (
                      <span className="font-medium text-slate-700 truncate block" title={item.label}>
                        {item.label}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-bold text-slate-900 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                    {numberFormat.format(item.value)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-500 group-hover:bg-indigo-600"
                    style={{ width: `${Math.max(4, percent)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="py-8 text-center text-xs text-slate-400">
          <p>{emptyText}</p>
        </div>
      )}
    </section>
  );
}

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<string>("today");
  const [loading, setLoading] = useState<boolean>(true);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [error, setError] = useState<string>("");

  const loadData = useCallback(async (selectedPeriod: string) => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/analytics?period=${selectedPeriod}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Rapor verileri alınamadı.");
      }

      setReport(data.analytics);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Analiz raporu yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData(period);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [period, loadData]);

  const daily = report?.daily ?? [];
  const maxDailyViews = Math.max(...daily.map((d) => d.views), 1);
  const totals = report?.totals ?? { views: 0, visitors: 0, sessions: 0 };
  const viewsPerSession = totals.sessions > 0 ? (totals.views / totals.sessions).toFixed(1) : "1.0";

  const statCards = [
    { label: "Toplam Görüntüleme", value: totals.views, icon: "👁️", color: "from-blue-600 to-indigo-600", note: "Tüm sayfa ziyaretleri" },
    { label: "Tekil Ziyaretçi", value: totals.visitors, icon: "👤", color: "from-violet-600 to-purple-600", note: "Farklı tekil cihazlar" },
    { label: "Ziyaret Oturumu", value: totals.sessions, icon: "🔗", color: "from-emerald-600 to-teal-600", note: "Başlatılan oturumlar" },
    { label: "WhatsApp Tıklaması", value: report?.whatsapp_total ?? 0, icon: "💬", color: "from-green-500 to-emerald-600", note: `Ort. ${viewsPerSession} s/oturum` },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-16">
      {/* Üst Başlık & Filtreler */}
      <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Canlı Site Analizi
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/60">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Birinci Taraf (Gerçek Veri)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200/60">
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-ping"></span>
              {report?.active_visitors ?? 0} Canlı Aktif (Son 15 dk)
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Reklam engelleyicilere (AdBlock) takılmayan, sıfır kota tüketen anlık ziyaretçi ve ürün trafiği.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "today", label: "Bugün" },
            { id: "yesterday", label: "Dün" },
            { id: "7", label: "Son 7 Gün" },
            { id: "30", label: "Son 30 Gün" },
            { id: "90", label: "Son 90 Gün" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all shadow-sm ${
                period === item.id
                  ? "bg-indigo-600 text-white shadow-indigo-200"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => loadData(period)}
            title="Verileri Yenile"
            className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 shadow-sm"
          >
            <span className={loading ? "animate-spin" : ""}>🔄</span>
          </button>
        </div>
      </header>

      {/* Hata Uyarısı */}
      {error && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
          ⚠️ {error}
        </div>
      )}

      {/* KPI Kartları */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <article
            key={stat.label}
            className="relative overflow-hidden rounded-3xl border border-slate-100 bg-white p-5 shadow-sm transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{stat.label}</span>
              <span className="text-xl">{stat.icon}</span>
            </div>
            <p className="mt-3 text-3xl font-black text-slate-900">
              {loading ? "…" : typeof stat.value === "number" ? numberFormat.format(stat.value) : stat.value}
            </p>
            <p className="mt-1 text-xs text-slate-400">{stat.note}</p>
          </article>
        ))}
      </div>

      {/* Günlük Görüntüleme Grafiği */}
      <section className="rounded-3xl border border-slate-100 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">Günlük Sayfa Görüntüleme Eğilimi</h2>
            <p className="text-xs text-slate-400 mt-0.5">Ziyaretçilerin günlere göre dağılımı</p>
          </div>
          {loading && <span className="text-xs font-semibold text-indigo-600 animate-pulse">Güncelleniyor…</span>}
        </div>

        <div className="flex h-56 items-end gap-1.5 sm:gap-3 pt-6 border-b border-slate-100 pb-2">
          {daily.map((d, index) => {
            const heightPercent = d.views ? Math.max(8, (d.views / maxDailyViews) * 100) : 0;
            return (
              <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                {/* Tooltip */}
                <div className="pointer-events-none absolute -top-10 z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg group-hover:block">
                  {dateFormat.format(new Date(`${d.date}T00:00:00Z`))}: {numberFormat.format(d.views)} görüntüleme
                </div>

                <span className="mb-1 text-[10px] font-bold text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity">
                  {d.views || ""}
                </span>

                <div className="w-full flex h-full items-end">
                  <div
                    className="w-full rounded-t-xl bg-gradient-to-t from-indigo-600 to-indigo-400 group-hover:from-indigo-700 group-hover:to-indigo-500 transition-all duration-300"
                    style={{ height: `${heightPercent}%` }}
                  />
                </div>

                <span className="mt-2 text-[10px] text-slate-400 truncate max-w-full">
                  {daily.length <= 14 || index % Math.ceil(daily.length / 10) === 0 || index === daily.length - 1
                    ? dateFormat.format(new Date(`${d.date}T00:00:00Z`))
                    : ""}
                </span>
              </div>
            );
          })}

          {!loading && !daily.length && (
            <p className="m-auto py-16 text-center text-xs text-slate-400">Bu dönem için kayıt bulunmuyor.</p>
          )}
        </div>
      </section>

      {/* Canlı Ziyaretçi & Sayfa Takibi */}
      <section className="rounded-3xl border border-blue-100 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-800">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500 animate-ping"></span>
              Canlı Sayfa Takibi (Son 15 Dakika)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Şu anda sitede aktif olan ziyaretçilerin bulunduğu sayfalar, IP ve tahmini konumları
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            {report?.live_visitors?.length ?? 0} aktif kişi
          </span>
        </div>

        {report?.live_visitors?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-2 font-semibold">Bulunduğu Sayfa</th>
                  <th className="pb-2 font-semibold">Konum (Tahmini)</th>
                  <th className="pb-2 font-semibold">IP Adresi</th>
                  <th className="pb-2 font-semibold">Cihaz</th>
                  <th className="pb-2 font-semibold text-right">Son Aktivite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {report.live_visitors.map((v) => (
                  <tr key={v.visitor_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 max-w-[260px] truncate">
                      <Link
                        href={v.path}
                        target="_blank"
                        className="font-semibold text-indigo-600 hover:underline"
                        title={v.page_title}
                      >
                        {v.path}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{v.location}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">{v.ip}</td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      {({ mobile: "📱 Mobil", desktop: "💻 Masaüstü", tablet: "📟 Tablet" } as Record<string, string>)[
                        v.device_type
                      ] || v.device_type}
                    </td>
                    <td className="py-2.5 text-right text-slate-400">
                      {new Date(v.last_seen).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-slate-400">
            Son 15 dakika içinde aktif ziyaretçi bulunmuyor.
          </p>
        )}
      </section>

      {/* Sıralamalar (Top Ürünler, WhatsApp, Aramalar, Lokasyonlar, Cihazlar, Kaynaklar) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RankingCard
          title="En Çok WhatsApp'tan Sorulan Ürünler"
          icon="💬"
          items={(report?.whatsapp_clicks ?? []).map((w) => ({
            label: w.sku ? `${w.sku} (${w.path})` : w.path,
            subLabel: w.sku ? `Ürün: ${w.sku}` : w.path === "/" ? "Ana Sayfa / Sipariş Hattı" : w.path,
            value: w.count,
            href: w.path,
          }))}
          isLink={true}
          emptyText="Bu dönemde henüz WhatsApp butonuna tıklama kaydedilmedi."
        />

        <RankingCard
          title="Tahmini Lokasyonlar (Şehir / Ülke)"
          icon="📍"
          items={(report?.locations ?? []).map((loc) => ({
            label: loc.name,
            value: loc.views,
          }))}
          emptyText="Henüz konum verisi bulunmuyor (Canlı Vercel ortamında otomatik dolar)."
        />
        <RankingCard
          title="En Çok İncelenen Ürünler ve Sayfalar"
          icon="🔥"
          items={(report?.top_pages ?? []).map((page) => ({
            label: page.path,
            subLabel: page.title || page.path,
            value: page.views,
            href: page.path,
          }))}
          isLink={true}
          emptyText="Bu dönemde henüz sayfa incelemesi kaydedilmedi."
        />

        <RankingCard
          title="Sitede En Çok Aranan Kelimeler"
          icon="🔍"
          items={(report?.searches ?? []).map((s) => ({
            label: s.term,
            value: s.count,
          }))}
          emptyText="Kullanıcılar henüz bu dönemde arama yapmadı."
        />

        <RankingCard
          title="Cihaz Türleri"
          icon="📱"
          items={(report?.devices ?? []).map((d) => ({
            label:
              ({ mobile: "📱 Mobil Cihazlar", desktop: "💻 Masaüstü Bilgisayar", tablet: "📟 Tablet" } as Record<
                string,
                string
              >)[d.device] || d.device,
            value: d.views,
          }))}
          emptyText="Cihaz verisi bulunamadı."
        />

        <RankingCard
          title="Trafik Kaynakları (Referrers)"
          icon="🌐"
          items={(report?.referrers ?? []).map((r) => ({
            label: r.source || "Doğrudan (Direct / Yer İmleri)",
            value: r.views,
          }))}
          emptyText="Harici yönlendirme kaydı yok (Ziyaretçiler doğrudan geliyor)."
        />
      </div>
    </div>
  );
}
