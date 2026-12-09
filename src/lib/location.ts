import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export type Coords = {
  lat: number;
  lng: number;
  accuracy?: number;
  heading?: number | null;
};

const OPTIONS = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };

async function ensurePermission() {
  if (!Capacitor.isNativePlatform()) return; // بالمتصفح، المتصفح نفسه يطلب الإذن
  const status = await Geolocation.checkPermissions();
  if (status.location !== "granted") {
    const req = await Geolocation.requestPermissions();
    if (req.location !== "granted") throw new Error("لازم تسمح للتطبيق يوصل لموقعك");
  }
}

/** يجيب الموقع الحالي مرة وحدة */
export async function getCurrentLocation(): Promise<Coords> {
  await ensurePermission();
  const pos = await Geolocation.getCurrentPosition(OPTIONS);
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: pos.coords.accuracy,
    heading: pos.coords.heading,
  };
}

/** يتابع الموقع باستمرار. يرجع دالة لإيقاف المتابعة */
export async function watchLocation(
  onChange: (c: Coords) => void,
  onError?: (e: unknown) => void,
): Promise<() => void> {
  await ensurePermission();
  const id = await Geolocation.watchPosition(OPTIONS, (pos, err) => {
    if (err || !pos) {
      onError?.(err);
      return;
    }
    onChange({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      heading: pos.coords.heading,
    });
  });
  return () => {
    Geolocation.clearWatch({ id });
  };
}
