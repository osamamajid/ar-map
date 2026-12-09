import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { extractShareId } from "./config";

/**
 * لما المستخدم يضغط رابط المشاركة والتطبيق مثبت، النظام يفتح التطبيق
 * ويبعثله الرابط. هنا نقرأ الرابط ونروح لشاشة عرض الموقع.
 * يشتغل للحالتين: التطبيق مسكر (يفتح من جديد) أو مفتوح بالخلفية.
 */
export function useDeepLinks() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const open = (url?: string) => {
      if (!url) return;
      const id = extractShareId(url);
      if (id) navigate(`/s/${id}`, { replace: false });
    };

    // التطبيق انفتح من الرابط وهو مسكر
    App.getLaunchUrl().then((r) => open(r?.url));

    // التطبيق كان مفتوح أو بالخلفية
    const listener = App.addListener("appUrlOpen", (e) => open(e.url));
    return () => {
      listener.then((l) => l.remove());
    };
  }, [navigate]);
}
