import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

// TalkBack / VoiceOver açık mı; açılıp kapanınca güncellenir
export function useScreenReaderEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => {
        if (active) setEnabled(value);
      })
      .catch(() => {
        // Sorgulanamazsa kapalı varsayılır
      });
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setEnabled);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return enabled;
}
