export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
export const PUBLIC_BASE_URL = (import.meta.env.VITE_PUBLIC_BASE_URL as string) ?? window.location.origin;
export const APP_SCHEME = (import.meta.env.VITE_APP_SCHEME as string) || "armap";

/** رابط الويب اللي ينرسل (واتساب، تيليگرام...). يفتح التطبيق إذا مثبت، وإلا يفتح بالمتصفح */
export const webShareUrl = (id: string) => `${PUBLIC_BASE_URL}/s/${id}`;

/** رابط خاص يفتح التطبيق مباشرة */
export const appShareUrl = (id: string) => `${APP_SCHEME}://s/${id}`;

/** يطلع id المشاركة من أي رابط (https://.../s/ID أو armap://s/ID) */
export function extractShareId(url: string): string | null {
  const m = url.match(/\/s\/([0-9a-fA-F-]{36})/) ?? url.match(/:\/\/s\/([0-9a-fA-F-]{36})/);
  return m ? m[1] : null;
}
