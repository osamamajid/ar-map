import { useEffect, useMemo, useState } from "react";
import MapView, { type MapMarker } from "../components/MapView";
import { getCurrentLocation, watchLocation, type Coords } from "../lib/location";
import { createShare, sendShareLink, stopShare, type LocationShare } from "../lib/shares";
import { getSavedActiveShare, isTracking, onTrackedLocation, startLiveTracking, stopLiveTracking } from "../lib/liveTracker";

const DURATIONS = [15, 60, 240]; // بالدقائق

/** الشاشة الرئيسية: يجيب موقعي ويعرضه، ويسوي رابط مشاركة */
export default function SharePage() {
  const [me, setMe] = useState<Coords | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(() => localStorageGet("armap:name"));
  const [live, setLive] = useState(true);
  const [minutes, setMinutes] = useState(60);
  // إذا كانت أكو مشاركة مباشرة شغالة (والتطبيق انسد وانفتح) نرجعها
  const [share, setShare] = useState<LocationShare | null>(() => getSavedActiveShare());
  const [busy, setBusy] = useState(false);

  // متابعة موقعي على الخريطة طول ما الشاشة مفتوحة
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    getCurrentLocation()
      .then((c) => !cancelled && setMe(c))
      .catch((e) => setError(errorText(e)));
    watchLocation(
      (c) => setMe(c),
      (e) => setError(errorText(e)),
    )
      .then((s) => (cancelled ? s() : (stop = s)))
      .catch((e) => setError(errorText(e)));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // المشاركة المباشرة: التتبع يشتغل حتى بالخلفية (liveTracker)
  useEffect(() => {
    const off = onTrackedLocation((c) => setMe(c));
    if (share?.is_live && !isTracking()) {
      startLiveTracking(share, () => setShare(null)).catch((e) => setError(errorText(e)));
    }
    return off;
  }, [share]);

  const markers = useMemo<MapMarker[]>(
    () => (me ? [{ id: "me", lat: me.lat, lng: me.lng, color: "#2563eb", label: "أنا" }] : []),
    [me],
  );

  async function onShare() {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      localStorageSet("armap:name", name);
      const s = await createShare(me, { live, minutes, senderName: name });
      if (s.is_live) await startLiveTracking(s, () => setShare(null));
      setShare(s);
      await sendShareLink(s);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function onStop() {
    if (!share) return;
    await stopLiveTracking();
    await stopShare(share.id);
    setShare(null);
  }

  return (
    <div className="screen">
      <MapView markers={markers} followId={share?.is_live ? "me" : undefined} />

      <div className="sheet">
        {error && <p className="error">{error}</p>}
        {!me && !error && <p className="muted">جاري تحديد موقعك…</p>}
        {me && (
          <p className="muted">
            دقة الموقع: ±{Math.round(me.accuracy ?? 0)} متر
          </p>
        )}

        {!share ? (
          <>
            <input
              className="input"
              placeholder="اسمك (يظهر للي تبعثله)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="row">
              <button className={live ? "chip active" : "chip"} onClick={() => setLive(true)}>
                موقع مباشر
              </button>
              <button className={!live ? "chip active" : "chip"} onClick={() => setLive(false)}>
                موقعي الحالي فقط
              </button>
            </div>
            <div className="row">
              {DURATIONS.map((d) => (
                <button key={d} className={minutes === d ? "chip active" : "chip"} onClick={() => setMinutes(d)}>
                  {d < 60 ? `${d} دقيقة` : `${d / 60} ساعة`}
                </button>
              ))}
            </div>
            <button className="primary" disabled={!me || busy} onClick={onShare}>
              {busy ? "جاري التجهيز…" : "📍 شارك موقعي"}
            </button>
          </>
        ) : (
          <>
            <p>
              {share.is_live ? "🟢 موقعك المباشر يتشارك" : "تم إنشاء رابط موقعك"} — ينتهي الساعة{" "}
              {new Date(share.expires_at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}
            </p>
            <div className="row">
              <button className="primary" onClick={() => sendShareLink(share)}>
                أرسل الرابط مرة ثانية
              </button>
              <button className="danger" onClick={onStop}>
                إيقاف المشاركة
              </button>
            </div>
            {share.is_live && <p className="muted">موقعك يبقى يتحدث حتى لو صغّرت التطبيق أو قفلت الشاشة.</p>}
          </>
        )}
      </div>
    </div>
  );
}

function errorText(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "صار خطأ، حاول مرة ثانية";
}

function localStorageGet(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function localStorageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* تجاهل */
  }
}
