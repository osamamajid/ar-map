import { useEffect, useRef } from "react";
import maplibregl, { type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label: string;
};

// خريطة OpenStreetMap مجانية. للإنتاج استخدم مزود tiles خاص (مثل MapTiler) لأن خوادم OSM للاستخدام الخفيف
const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

type Props = {
  markers: MapMarker[];
  /** id العلامة اللي الخريطة تتبعها */
  followId?: string;
};

export default function MapView({ markers, followId }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef(new Map<string, maplibregl.Marker>());
  const fittedRef = useRef(false);

  // إنشاء الخريطة مرة وحدة
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: [44.3661, 33.3152], // بغداد كبداية
      zoom: 11,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-left");
    mapRef.current = map;
    const refs = markerRefs.current;
    return () => {
      refs.forEach((m) => m.remove());
      refs.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // تحديث العلامات
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set<string>();

    for (const m of markers) {
      seen.add(m.id);
      let marker = markerRefs.current.get(m.id);
      if (!marker) {
        const el = document.createElement("div");
        el.className = "pin";
        el.style.setProperty("--pin-color", m.color);
        el.innerHTML = `<span class="pin-dot"></span><span class="pin-label"></span>`;
        marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([m.lng, m.lat]).addTo(map);
        markerRefs.current.set(m.id, marker);
      } else {
        marker.setLngLat([m.lng, m.lat]);
      }
      const label = marker.getElement().querySelector(".pin-label");
      if (label) label.textContent = m.label;
    }

    // حذف العلامات اللي ما بقت
    for (const [id, marker] of markerRefs.current) {
      if (!seen.has(id)) {
        marker.remove();
        markerRefs.current.delete(id);
      }
    }

    if (markers.length === 0) return;

    if (followId) {
      const target = markers.find((m) => m.id === followId);
      if (target) map.easeTo({ center: [target.lng, target.lat], zoom: Math.max(map.getZoom(), 15) });
    } else if (!fittedRef.current) {
      // أول مرة: نخلي كل العلامات تبين بالشاشة
      fittedRef.current = true;
      if (markers.length === 1) {
        map.jumpTo({ center: [markers[0].lng, markers[0].lat], zoom: 15 });
      } else {
        const bounds = new maplibregl.LngLatBounds();
        markers.forEach((m) => bounds.extend([m.lng, m.lat]));
        map.fitBounds(bounds, { padding: 80, maxZoom: 16 });
      }
    }
  }, [markers, followId]);

  return <div ref={containerRef} className="map" />;
}
