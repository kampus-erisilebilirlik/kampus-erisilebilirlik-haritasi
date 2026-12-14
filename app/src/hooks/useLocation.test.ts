import * as Location from "expo-location";

import { useLocationStore } from "./useLocation";

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 4, BestForNavigation: 6 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
  useLocationStore.setState({ permission: "unknown", locating: false, watching: false, last: null });
});

describe("useLocationStore.locate", () => {
  it("izin reddedilirse konum istemez", async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: false } as never);
    expect(await useLocationStore.getState().locate()).toEqual({ ok: false, reason: "denied" });
    expect(useLocationStore.getState().permission).toBe("denied");
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it("ön plan konumunu dengeli doğrulukla alır ve doğruluğu verir", async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest
      .mocked(Location.getCurrentPositionAsync)
      .mockResolvedValue({ coords: { latitude: 38.02, longitude: 32.51, accuracy: 75 } } as never);
    const result = await useLocationStore.getState().locate();
    expect(result).toEqual({ ok: true, position: { latitude: 38.02, longitude: 32.51 }, accuracyM: 75 });
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Balanced });
    expect(useLocationStore.getState()).toMatchObject({ permission: "granted", locating: false });
  });

  it("konum servisi hata verirse 'unavailable' döner ve beklemeyi bitirir", async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest.mocked(Location.getCurrentPositionAsync).mockRejectedValue(new Error("Location services are disabled"));
    expect(await useLocationStore.getState().locate()).toEqual({ ok: false, reason: "unavailable" });
    expect(useLocationStore.getState().locating).toBe(false);
  });
});

describe("useLocationStore.checkPermission", () => {
  it("izin önceden verildiyse sormadan işaretler", async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue({ granted: true } as never);
    expect(await useLocationStore.getState().checkPermission()).toBe("granted");
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("useLocationStore.watch", () => {
  it("canlı konum akışını başlatır, güncellemeleri iletir ve stop ile durdurur", async () => {
    const remove = jest.fn();
    let emit: ((loc: Location.LocationObject) => void) | undefined;
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest.mocked(Location.watchPositionAsync).mockImplementation(async (_opts, cb) => {
      emit = cb;
      return { remove };
    });

    const updates: number[] = [];
    const res = await useLocationStore.getState().watch((fix) => updates.push(fix.position.latitude));
    expect(res.ok).toBe(true);
    expect(useLocationStore.getState().watching).toBe(true);

    emit?.({ coords: { latitude: 38.025, longitude: 32.51, accuracy: 8 } } as Location.LocationObject);
    expect(updates).toEqual([38.025]);
    expect(useLocationStore.getState().last).toEqual({
      position: { latitude: 38.025, longitude: 32.51 },
      accuracyM: 8,
    });

    if (res.ok) res.stop();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(useLocationStore.getState().watching).toBe(false);
  });

  it("izin reddedilirse izleme başlatmaz", async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: false } as never);
    expect(await useLocationStore.getState().watch()).toEqual({ ok: false, reason: "denied" });
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
  });
});
