"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const TRACK_ENDPOINT = "/api/pulse";

function isIgnoredPath(pathname: string): boolean {
  return (
    !pathname ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname === "/login"
  );
}

function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  try {
    let vid = localStorage.getItem("ezm_vid");
    if (!vid || vid.length < 8) {
      vid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().replace(/-/g, "")
          : Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem("ezm_vid", vid);
    }
    return vid;
  } catch {
    return "anon-" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  }
}

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let sid = sessionStorage.getItem("ezm_sid");
    if (!sid || sid.length < 4) {
      sid = Math.random().toString(36).substring(2) + Date.now().toString(36);
      sessionStorage.setItem("ezm_sid", sid);
    }
    return sid;
  } catch {
    return "ses-" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  }
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android.*mobile|blackberry|phone|iemobile|edga/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

function sendViaBeacon(serialized: string): boolean {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([serialized], { type: "application/json" });
      return navigator.sendBeacon(TRACK_ENDPOINT, blob);
    }
  } catch {
    // fallback yok say
  }
  return false;
}

export function sendAnalyticsEvent(
  eventName: "page_view" | "search" | "page_leave",
  details: Record<string, unknown>,
  overridePath?: string
) {
  if (typeof window === "undefined") return;

  const pathname = overridePath || window.location.pathname;
  if (isIgnoredPath(pathname)) {
    return;
  }

  const uid = getVisitorId();
  const sid = getSessionId();
  if (!uid || !sid) return;

  const payload = {
    eventName,
    path: pathname,
    pageTitle: (document.title || "").slice(0, 160),
    uid,
    sid,
    deviceType: getDeviceType(),
    referrer: (document.referrer || "").slice(0, 300),
    ...details,
  };

  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return;
  }

  // fetch keepalive birincil yöntem: sendBeacon'ın engelleyicilerde sessizce true dönüp kaybolmasını önler
  if (typeof fetch === "function") {
    fetch(TRACK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: serialized,
      keepalive: true,
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((res) => {
        if (!res.ok && eventName === "page_leave") {
          sendViaBeacon(serialized);
        }
      })
      .catch(() => {
        sendViaBeacon(serialized);
      });
    return;
  }

  sendViaBeacon(serialized);
}

export default function SiteAnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (isIgnoredPath(pathname)) {
      return;
    }

    if (lastTrackedPath.current === pathname) {
      return;
    }

    // Sayfa başlığının güncellenmesi için kısa bir bekleme;
    // lastTrackedPath yalnızca gönderim anında işaretlenir (Strict Mode / erken iptalde kayıt kaybolmaz)
    const timer = window.setTimeout(() => {
      lastTrackedPath.current = pathname;
      sendAnalyticsEvent("page_view", {}, pathname);
    }, 50);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Tarayıcı geri/ileri (bfcache) dönüşlerinde yeniden page_view kaydet
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const currentPath = window.location.pathname;
      if (isIgnoredPath(currentPath)) return;
      lastTrackedPath.current = currentPath;
      sendAnalyticsEvent("page_view", {}, currentPath);
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  // Tüm WhatsApp (wa.me) buton tıklamalarını otomatik yakala
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href*="wa.me"]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const currentPath = window.location.pathname;
      if (isIgnoredPath(currentPath)) return;

      let sku = "";
      if (currentPath.startsWith("/product/")) {
        try {
          sku = decodeURIComponent(currentPath.replace("/product/", "").split("/")[0] || "");
        } catch {
          sku = "";
        }
      }

      sendAnalyticsEvent(
        "page_leave",
        {
          action: "whatsapp_click",
          sku,
          label: (anchor.textContent || "").trim().slice(0, 80),
        },
        currentPath
      );
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });
    return () => document.removeEventListener("click", handleDocumentClick, { capture: true });
  }, []);

  return null;
}
