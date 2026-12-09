import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { ensureSignedIn, supabase } from "./supabase";
import type { Coords } from "./location";
import { webShareUrl } from "./config";

export type LocationShare = {
  id: string;
  owner_id: string;
  sender_name: string | null;
  lat: number;
  lng: number;
  accuracy: number | null;
  heading: number | null;
  is_live: boolean;
  updated_at: string;
  expires_at: string;
};

/** يسوي مشاركة جديدة ويرجعها */
export async function createShare(
  coords: Coords,
  opts: { live: boolean; minutes: number; senderName?: string },
): Promise<LocationShare> {
  await ensureSignedIn();
  const expires = new Date(Date.now() + opts.minutes * 60_000).toISOString();
  const { data, error } = await supabase
    .from("location_shares")
    .insert({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy ?? null,
      heading: coords.heading ?? null,
      is_live: opts.live,
      sender_name: opts.senderName?.trim() || null,
      expires_at: expires,
    })
    .select()
    .single();
  if (error) throw error;
  return data as LocationShare;
}

/** يحدث موقع مشاركة مباشرة */
export async function updateShareLocation(id: string, coords: Coords) {
  const { error } = await supabase
    .from("location_shares")
    .update({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy ?? null,
      heading: coords.heading ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
}

/** يوقف المشاركة فوراً (ينهيها) */
export async function stopShare(id: string) {
  await supabase
    .from("location_shares")
    .update({ expires_at: new Date().toISOString(), is_live: false })
    .eq("id", id);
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
