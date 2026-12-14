import type { MapStyleElement } from "react-native-maps";

// Yüksek kontrast harita altlığı (Google Haritalar, Android). userInterfaceStyle Android'de etkisiz olduğu için
// stil açıkça verilir. Siyah zemin, beyaz yazı ve beyaz kenarlı yollar/binalar; dikkat dağıtan işletme simgeleri gizli
export const highContrastMapStyle: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#000000" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#FFFFFF" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#000000" }, { weight: 3 }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#3A3A3A" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "landscape.man_made", elementType: "geometry.stroke", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0B2A4A" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

// Karanlık mod harita altlığı (Google Haritalar, Android): derin gece arduvazı, sade yollar, işletme gürültüsü azaltılmış
export const darkMapStyle: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#151D26" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#9FB0C2" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0D131A" }, { weight: 2 }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#162A24" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#253240" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1C2632" }] },
  { featureType: "road.arterial", elementType: "geometry.fill", stylers: [{ color: "#2E3E4F" }] },
  { featureType: "landscape.man_made", elementType: "geometry.stroke", stylers: [{ color: "#2A3948" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0C2233" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

// Android'de sistem koyu temadayken bile uygulama açık temadaysa harita altlığı açık ve okunaklı kalır
export const lightMapStyle: MapStyleElement[] = [
  { elementType: "geometry", stylers: [{ color: "#EEF2F6" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#2D3A45" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#FFFFFF" }, { weight: 2 }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#DCEAD9" }] },
  { featureType: "landscape.man_made", elementType: "geometry.fill", stylers: [{ color: "#DDE4EC" }] },
  { featureType: "landscape.man_made", elementType: "geometry.stroke", stylers: [{ color: "#B8C4D0" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#D0D9E2" }] },
  { featureType: "road.arterial", elementType: "geometry.fill", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#C6DEF1" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];
