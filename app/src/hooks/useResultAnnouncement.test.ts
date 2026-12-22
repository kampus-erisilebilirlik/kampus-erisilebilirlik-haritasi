import { act, renderHook } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import { RESULT_ANNOUNCE_DELAY_MS, useResultAnnouncement } from "./useResultAnnouncement";

describe("useResultAnnouncement", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("yazma durunca sonuç sayısını bir kez duyurur", async () => {
    const { rerender } = await renderHook(({ q, m }: { q: string; m: string }) => useResultAnnouncement(q, m), {
      initialProps: { q: "Tek", m: "5 sonuç bulundu" },
    });
    await rerender({ q: "Tekno", m: "3 sonuç bulundu" });
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTime(RESULT_ANNOUNCE_DELAY_MS));
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith("3 sonuç bulundu");
  });

  it("sorgu boşsa duyuru yapmaz", async () => {
    await renderHook(() => useResultAnnouncement("  ", "Eşleşen bina veya nokta yok"));
    await act(() => jest.advanceTimersByTime(RESULT_ANNOUNCE_DELAY_MS * 2));
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});
