"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

function getVisitorId(): string {
  if (typeof window === "undefined") return "";
  try {
    let vid = localStorage.getItem("ezm_vid");
    if (!vid || vid.length < 8) {
      vid = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "")
        : Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem("ezm_vid", vid);
    }
    return vid;
  } catch {
    return "anon-" + Math.random().toString(36).substring(2, 10);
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
    return "ses-" + Math.random().toString(36).substring(2, 10);
  }
}

function getDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobile|iphone|ipod|android.*mobile|blackberry|phone|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

export function sendAnalyticsEvent(
  eventName: "page_view" | "search" | "page_leave",
  details: Record<string, unknown>
) {
  if (typeof window === "undefined") return;

  const pathname = window.location.pathname;
  if (pathname.startsWith("/admin") || pathname.startsWith("/api") || pathname === "/login") {
    return;
  }

  const payload = {
    eventName,
    path: pathname,
    pageTitle: document.title || "",
    uid: getVisitorId(),
    sid: getSessionId(),
    deviceType: getDeviceType(),
    referrer: document.referrer || "",
    ...details,
  };

  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });

  if (navigator.sendBeacon) {
    const success = navigator.sendBeacon("/api/analytics/events", blob);
    if (success) return;
  }

  fetch("/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}

export default function SiteAnalyticsTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/api") || pathname === "/login") {
      return;
    }

    if (lastTrackedPath.current === pathname) {
      return;
    }

    lastTrackedPath.current = pathname;

    // Sayfa başlığının DOM'da güncellenmesi için ufak bir gecikmeyle gönder
    const timer = setTimeout(() => {
      sendAnalyticsEvent("page_view", {});
    }, 200);

    return () => clearTimeout(timer);
  }, [pathname]);

  // Tüm WhatsApp (wa.me) buton tıklamalarını otomatik yakala
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href*="wa.me"]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const currentPath = window.location.pathname;
      if (currentPath.startsWith("/admin") || currentPath === "/login") return;

      let sku = "";
      if (currentPath.startsWith("/product/")) {
        try {
          sku = decodeURIComponent(currentPath.replace("/product/", "").split("/")[0] || "");
        } catch {
          sku = "";
        }
      }

      sendAnalyticsEvent("page_leave", {
        action: "whatsapp_click",
        sku,
        label: (anchor.textContent || "").trim().slice(0, 80),
      });
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });
    return () => document.removeEventListener("click", handleDocumentClick, { capture: true });
  }, []);

  return null;
}
