import { useEffect } from "react";
import { AccessibilityInfo } from "react-native";

export const RESULT_ANNOUNCE_DELAY_MS = 700;

// Arama kutusuna yazarken sonuç sayısı, yazma durunca bir kez ekran okuyucuya duyurulur (WCAG 4.1.3).
// Her harfte duyuru yapılmaz; sorgu boşsa hiç duyurulmaz.
export function useResultAnnouncement(query: string, message: string) {
  useEffect(() => {
    if (query.trim().length === 0) return;
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(message), RESULT_ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query, message]);
}
