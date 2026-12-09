import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import MapView, { type MapMarker } from "../components/MapView";
import { fetchShare, subscribeToShare, type LocationShare } from "../lib/shares";
import { watchLocation, type Coords } from "../lib/location";
import { appShareUrl } from "../lib/config";

/** الشاشة اللي تنفتح عند المستلم: تعرض موقع المرسل (ومباشرة إذا كان live) + موقع المستلم */
export default function ViewSharePage() {
  const { id = "" } = useParams();
  const [share, setShare] = useState<LocationShare | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "missing">("loading");
  const [me, setMe] = useState<Coords | null>(null);
  const [follow, setFollow] = useState(true);

  // جلب المشاركة + الاستماع للتحديثات المباشرة
  useEffect(() => {
    let unsub: (() => void) | undefined;
    fetchShare(id)
      .then((s) => {
        if (!s) return setStatus("missing");
        setShare(s);
        setStatus("ok");
        if (s.is_live) unsub = subscribeToShare(id, (u) => setShare(u));
      })
      .catch(() => setStatus("missing"));
    return () => unsub?.();
  }, [id]);

  // موقع المستلم نفسه (اختياري، إذا سمح)
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    watchLocation((c) => setMe(c))
      .then((s) => (cancelled ? s() : (stop = s)))
      .catch(() => {});
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // إذا انفتح بالمتصفح على الموبايل: نحاول نفتح التطبيق
  const isWeb = !Capacitor.isNativePlatform();

  const expired = share ? new Date(share.expires_at).getTime() < Date.now() : false;

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (share) {
      list.push({
        id: "sender",
        lat: share.lat,
        lng: share.lng,
        color: "#dc2626",
        label: share.sender_name || "المرسل",
      });
    }
    if (me) list.push({ id: "me", lat: me.lat, lng: me.lng, color: "#2563eb", label: "أنا" });
    return list;
  }, [share, me]);

  if (status === "missing" || expired) {
    return (
      <div className="center">
        <p>انتهت هذه المشاركة أو الرابط غير صحيح.</p>
        <Link className="primary" to="/">
          شارك موقعك أنت
        </Link>
      </div>
    );
  }

  const distance = share && me ? haversineKm(me, share) : null;
  const navUrl = share
    ? `https://www.google.com/maps/dir/?api=1&destination=${share.lat},${share.lng}`
    : "#";

  return (
    <div className="screen">
      <MapView markers={markers} followId={follow && share?.is_live ? "sender" : undefined} />
      <div className="sheet">
        {status === "loading" && <p className="muted">جاري تحميل الموقع…</p>}
        {share && (
          <>
            <p>
              <b>{share.sender_name || "شخص"}</b> {share.is_live ? "يشارك موقعه المباشر 🟢" : "شارك موقعه وياك"}
            </p>
            <p className="muted">
              آخر تحديث: {new Date(share.updated_at).toLocaleTimeString("ar-IQ")}
              {distance !== null && ` • يبعد عنك ${distance < 1 ? Math.round(distance * 1000) + " متر" : distance.toFixed(1) + " كم"}`}
            </p>
            <div className="row">
              <a className="primary" href={navUrl} target="_blank" rel="noreferrer">
                🧭 خذني إله
              </a>
              {share.is_live && (
                <button className="chip" onClick={() => setFollow((f) => !f)}>
                  {follow ? "إيقاف التتبع" : "تتبع الموقع"}
                </button>
              )}
            </div>
            {isWeb && (
              <a className="chip" href={appShareUrl(share.id)}>
                افتح بتطبيق AR Map
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
