import { Capacitor, registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin, Location } from "@capacitor-community/background-geolocation";
import { LocalNotifications } from "@capacitor/local-notifications";
import { watchLocation, type Coords } from "./location";
import { updateShareLocation, type LocationShare } from "./shares";

/**
 * يتابع موقعك ويرسله للسيرفر طول مدة المشاركة المباشرة،
 * حتى لو صغّرت التطبيق أو قفلت الشاشة.
 * - Android: يشتغل كخدمة ويه إشعار ثابت «موقعك يتشارك»
 * - iPhone: يشتغل بالخلفية ويه شريط أزرق فوق
 * - المتصفح: بس والصفحة مفتوحة
 */

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

const STORAGE_KEY = "armap:activeShare";
const MIN_UPDATE_MS = 4000; // أقل فرق بين تحديثين للسيرفر
const DISTANCE_FILTER_M = 10; // ما نحدث إلا إذا تحرك 10 متر أو أكثر

type Listener = (c: Coords) => void;

let watcherId: string | null = null; // للتطبيق
let stopWebWatch: (() => void) | null = null; // للمتصفح
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
let activeShare: LocationShare | null = null;
let lastSent = 0;
const listeners = new Set<Listener>();

export function isTracking() {
  return watcherId !== null || stopWebWatch !== null;
}

/** المشاركة المباشرة الشغالة (إذا انفتح التطبيق من جديد نرجعها) */
export function getSavedActiveShare(): LocationShare | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as LocationShare;
    if (new Date(s.expires_at).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

/** تستلم كل موقع جديد (حتى الشاشة تحدث الخريطة). ترجع دالة لإلغاء الاستلام */
export function onTrackedLocation(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function startLiveTracking(share: LocationShare, onExpired?: () => void): Promise<void> {
  await stopLiveTracking(false);
  activeShare = share;
  lastSent = 0;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(share));
  } catch {
    /* تجاهل */
  }

  // إيقاف تلقائي عند انتهاء المدة
  const msLeft = new Date(share.expires_at).getTime() - Date.now();
  expiryTimer = setTimeout(() => {
    stopLiveTracking().then(() => onExpired?.());
  }, Math.max(0, msLeft));

  if (Capacitor.isNativePlatform()) {
    await askNotificationPermission();
    watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: "AR Map — موقعك يتشارك",
        backgroundMessage: "اضغط هنا لفتح التطبيق أو إيقاف المشاركة",
        requestPermissions: true,
        stale: false,
        distanceFilter: DISTANCE_FILTER_M,
      },
      (location?: Location, error?: { code?: string; message?: string }) => {
        if (error) {
          if (error.code === "NOT_AUTHORIZED") {
            if (window.confirm("التطبيق يحتاج إذن الموقع حتى يشارك موقعك.\n\nتفتح الإعدادات هسه؟")) {
              BackgroundGeolocation.openSettings();
            }
          }
          return;
        }
        if (location) {
          handle({
            lat: location.latitude,
            lng: location.longitude,
            accuracy: location.accuracy,
            heading: location.bearing,
          });
        }
      },
    );
  } else {
    stopWebWatch = await watchLocation(handle);
  }
}

export async function stopLiveTracking(clearSaved = true): Promise<void> {
  if (watcherId) {
    await BackgroundGeolocation.removeWatcher({ id: watcherId }).catch(() => {});
    watcherId = null;
  }
  stopWebWatch?.();
  stopWebWatch = null;
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = null;
  activeShare = null;
  if (clearSaved) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* تجاهل */
    }
  }
}

function handle(c: Coords) {
  listeners.forEach((fn) => fn(c));
  const share = activeShare;
  if (!share) return;
  if (new Date(share.expires_at).getTime() <= Date.now()) {
    stopLiveTracking();
    return;
  }
  const now = Date.now();
  if (now - lastSent < MIN_UPDATE_MS) return;
  lastSent = now;
  updateShareLocation(share.id, c).catch(() => {
    lastSent = 0; // فشل الإرسال (ماكو نت مثلاً) — نعيد المحاولة ويه الموقع الجاي
  });
}

/** Android 13+ يحتاج إذن الإشعارات حتى يظهر إشعار «موقعك يتشارك» ويستمر التتبع */
async function askNotificationPermission() {
  if (Capacitor.getPlatform() !== "android") return;
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display !== "granted") await LocalNotifications.requestPermissions();
  } catch {
    /* تجاهل */
  }
}
