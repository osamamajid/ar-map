import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.osamamajid.armap",
  appName: "AR Map",
  webDir: "dist",
  android: {
    // يمنع توقف تحديثات الموقع بعد 5 دقائق بالخلفية
    useLegacyBridge: true,
  },
  plugins: {
    // يخلي طلبات الشبكة (ومنها Supabase) تطلع من الطبقة الأصلية،
    // لأن Android يبطّئ طلبات الـ WebView بعد 5 دقائق بالخلفية
    CapacitorHttp: { enabled: true },
  },
};

export default config;
