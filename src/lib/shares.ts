import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { supabase } from "./supabase";
import type { Coords } from "./location";
import { webShareUrl } from "./config";

export type LocationShare = {
  id: string;
  sender_name: string | null;
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  is_live: boolean;
  updated_at: string;
  expires_at: string;
};

/** مشاركة صاحبها انت: ويه المفتاح السري اللي يسمح تحدثها أو توقفها */
export type OwnedShare = LocationShare & { secret: string };

/** يسوي مشاركة جديدة ويرجعها ويه مفتاحها السري */
export async function createShare(
  coords: Coords,
  opts: { live: boolean; minutes: number; senderName?: string },
): Promise<OwnedShare> {
  const { data, error } = await supabase.rpc("create_location_share", {
    p_lat: coords.lat,
    p_lng: coords.lng,
    p_accuracy: coords.accuracy ?? null,
    p_heading: coords.heading ?? null,
    p_is_live: opts.live,
    p_sender_name: opts.senderName?.trim() || null,
    p_minutes: opts.minutes,
  });
  if (error) throw error;
  const res = data as { share: LocationShare; secret: string };
  return { ...res.share, secret: res.secret };
}

/** يحدث موقع مشاركة مباشرة */
export async function updateShareLocation(share: OwnedShare, coords: Coords) {
  const { error } = await supabase.rpc("update_location_share", {
    p_id: share.id,
    p_secret: share.secret,
    p_lat: coords.lat,
    p_lng: coords.lng,
    p_accuracy: coords.accuracy ?? null,
    p_heading: coords.heading ?? null,
  });
  if (error) throw error;
}

/** يوقف المشاركة فوراً (ينهيها) */
export async function stopShare(share: OwnedShare) {
  await supabase.rpc("stop_location_share", { p_id: share.id, p_secret: share.secret });
}

export async function fetchShare(id: string): Promise<LocationShare | null> {
  const { data, error } = await supabase.from("location_shares").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as LocationShare) ?? null;
}

/** يستمع لتحديثات المشاركة لحظياً. يرجع دالة لإلغاء الاستماع */
export function subscribeToShare(id: string, onUpdate: (s: LocationShare) => void): () => void {
  const channel = supabase
    .channel(`share-${id}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "location_shares", filter: `id=eq.${id}` },
      (payload) => onUpdate(payload.new as LocationShare),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

/** يفتح قائمة المشاركة بالجهاز (واتساب، تيليگرام، رسائل...) */
export async function sendShareLink(share: LocationShare) {
  const url = webShareUrl(share.id);
  const text = share.is_live ? "📍 تابع موقعي المباشر" : "📍 هذا موقعي";
  if (Capacitor.isNativePlatform()) {
    await Share.share({ title: "AR Map", text, url, dialogTitle: "شارك موقعك" });
  } else if (navigator.share) {
    await navigator.share({ title: "AR Map", text, url });
  } else {
    await navigator.clipboard.writeText(url);
    alert("انسخ الرابط: " + url);
  }
}
