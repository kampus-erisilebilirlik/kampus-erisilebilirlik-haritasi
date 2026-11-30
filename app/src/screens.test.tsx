import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";
import { AccessibilityInfo } from "react-native";

import ListScreen from "@/app/(tabs)/liste";
import BuildingScreen from "@/app/bina/[slug]";
import ReportScreen from "@/app/bildir/[pointId]";
import PointScreen from "@/app/nokta/[id]";
import RouteScreen from "@/app/rota/[pointId]";
import { useLocationStore } from "@/hooks/useLocation";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";

// Route dosyaları src/app dışındaki bu testten render edilir; yönlendirici ve Supabase taklit edilir
const mockParams = jest.fn();
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams(),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  Stack: { Screen: () => null },
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
// Rota haritası ekran okuyucudan gizli; testte yalnızca liste ve metinler denetlenir
jest.mock("react-native-maps", () => ({
  __esModule: true,
  default: () => null,
  Marker: () => null,
  Polyline: () => null,
  PROVIDER_GOOGLE: "google",
}));
jest.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://x/${path}` } }) }) },
  }),
}));

const building: Building = {
  id: "b1",
  slug: "teknoloji-fakultesi",
  name: "Teknoloji Fakültesi",
  summary: "Ana girişte rampa var.",
  score: "yellow",
  lat: 38.02,
  lng: 32.51,
  updated_at: "2026-10-20T10:00:00Z",
};

const ramp: Point = {
  id: "p1",
  building_id: "b1",
  type: "ramp",
  name: "Ana giriş rampası",
  status: "working",
  floor: 0,
  lat: 38.02,
  lng: 32.51,
  photo_path: "teknoloji-fakultesi/p1.jpg",
  verbal_directions: "",
  ramp_slope_pct: 6.5,
  ramp_width_cm: 120,
  ramp_has_handrail: null,
  has_tactile_paving: false,
  ts9111_compliant: false,
  updated_at: "2026-10-25T09:00:00Z",
};

beforeEach(() => {
  useDataStore.setState({
    buildings: [building],
    points: [ramp, { ...ramp, id: "p2", name: "Arka rampa", status: "broken", photo_path: null }],
    status: "ready",
  });
});

describe("nokta detayı", () => {
  it("fotoğraf açıklaması, ölçümler ve TS 9111 uyarısını gösterir", async () => {
    mockParams.mockReturnValue({ id: "p1" });
    await render(<PointScreen />);
    expect(screen.getByLabelText("Fotoğraf: Rampa, Ana giriş rampası, Teknoloji Fakültesi")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Bina: Teknoloji Fakültesi" })).toBeOnTheScreen();
    expect(screen.getByText("Zemin kat")).toBeOnTheScreen();
    expect(screen.getByText("Son güncelleme: 25 Ekim 2026")).toBeOnTheScreen();
    expect(screen.getByLabelText("Kılavuz iz (hissedilebilir yüzey): Yok")).toBeOnTheScreen();
    expect(screen.getByLabelText("Eğim: %6,5")).toBeOnTheScreen();
    expect(screen.getByLabelText("Korkuluk: Bilinmiyor")).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        /^TS 9111 \(Türk erişilebilirlik standardı\) ölçütlerini karşılamıyor\. Saha ölçümüne dayanan ön tespittir/,
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Sözlü tarif" })).toBeOnTheScreen();
    expect(screen.getByText("Bu nokta için sözlü tarif henüz eklenmedi.")).toBeOnTheScreen();
  });

  it("korkuluk taraf sayısı biliniyorsa onu yazar", async () => {
    useDataStore.setState({ points: [{ ...ramp, ramp_handrail_sides: 1 }] });
    mockParams.mockReturnValue({ id: "p1" });
    await render(<PointScreen />);
    expect(screen.getByLabelText("Korkuluk: Tek tarafta")).toBeOnTheScreen();
  });

  it("bilinmeyen nokta için bulunamadı der", async () => {
    mockParams.mockReturnValue({ id: "yok" });
    await render(<PointScreen />);
    expect(screen.getByText("Nokta bulunamadı. Silinmiş olabilir.")).toBeOnTheScreen();
  });

  it("veri yüklenirken bulunamadı demez", async () => {
    useDataStore.setState({ points: [], buildings: [], status: "loading" });
    mockParams.mockReturnValue({ id: "p1" });
    await render(<PointScreen />);
    expect(screen.queryByText("Nokta bulunamadı. Silinmiş olabilir.")).toBeNull();
  });
});

describe("nokta detayından sorun bildirme", () => {
  it("her noktada Sorun bildir, arızalıda ayrıca 'düzeldi mi' düğmesi var", async () => {
    mockParams.mockReturnValue({ id: "p1" });
    const { unmount } = await render(<PointScreen />);
    expect(screen.getByRole("button", { name: "Sorun bildir" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Bu nokta düzeldi mi? Bildirin" })).toBeNull();
    await unmount();

    mockParams.mockReturnValue({ id: "p2" });
    await render(<PointScreen />);
    expect(screen.getByRole("button", { name: "Bu nokta düzeldi mi? Bildirin" })).toBeOnTheScreen();
  });
});

describe("sorun bildir ekranı", () => {
  it("noktanın adını başlıkta verir, durum parametresiyle ön seçim yapar", async () => {
    mockParams.mockReturnValue({ pointId: "p2", durum: "working" });
    await render(<ReportScreen />);
    expect(screen.getByRole("header", { name: "Sorun bildir: Arka rampa" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Tekrar çalışıyor" })).toBeChecked();
  });

  it("geçersiz durum parametresinde 'arızalı' seçili gelir", async () => {
    mockParams.mockReturnValue({ pointId: "p1", durum: "x" });
    await render(<ReportScreen />);
    expect(screen.getByRole("radio", { name: "Çalışmıyor / arızalı" })).toBeChecked();
  });

  it("nokta yoksa bulunamadı der", async () => {
    mockParams.mockReturnValue({ pointId: "yok" });
    await render(<ReportScreen />);
    expect(screen.getByText("Nokta bulunamadı. Silinmiş olabilir.")).toBeOnTheScreen();
  });
});

describe("bina sayfası", () => {
  it("puanı, türe göre sayıları, arızalıları ve bulunmayan türleri gösterir", async () => {
    mockParams.mockReturnValue({ slug: "teknoloji-fakultesi" });
    await render(<BuildingScreen />);
    expect(screen.getByLabelText("Erişilebilirlik puanı: Kısmen erişilebilir")).toBeOnTheScreen();
    expect(screen.getByLabelText("Rampa: 2 (1 arızalı)")).toBeOnTheScreen();
    expect(screen.getByLabelText("Engelli tuvaleti: Bulunmuyor")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Rampalar (2)" })).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Rampa, Ana giriş rampası, Teknoloji Fakültesi, Zemin kat, Durum: Çalışıyor"),
    ).toBeOnTheScreen();
  });

  it("puan kuralını açılınca gösterir ve bu binanınkini işaretler", async () => {
    mockParams.mockReturnValue({ slug: "teknoloji-fakultesi" });
    await render(<BuildingScreen />);
    const toggle = screen.getByRole("button", { name: "Puan nasıl belirlenir?" });
    expect(toggle).toBeCollapsed();
    await fireEvent.press(toggle);
    expect(screen.getByRole("button", { name: "Puan nasıl belirlenir?" })).toBeExpanded();
    expect(screen.getByLabelText(/^Kısmen erişilebilir \(bu bina\): Basamaksız giriş var/)).toBeOnTheScreen();
  });

  it("bilinmeyen bina için haritaya dönüş sunar", async () => {
    mockParams.mockReturnValue({ slug: "yok" });
    await render(<BuildingScreen />);
    expect(screen.getByText("Bina bulunamadı.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Haritaya dön" })).toBeOnTheScreen();
  });
});

describe("liste ekranında konuma göre sıralama", () => {
  const permission = (granted: boolean) => ({ granted }) as Location.LocationPermissionResponse;
  const position = (latitude: number) =>
    ({ coords: { latitude, longitude: 32.51, accuracy: 10 } }) as Location.LocationObject;

  beforeEach(() => {
    useLocationStore.setState({ permission: "unknown", locating: false, last: null });
    jest.mocked(Location.getCurrentPositionAsync).mockReset();
    // Açılışta izin yok: konum yalnızca kullanıcı butona basınca istenir
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockClear()
      .mockImplementation(() => undefined);
  });

  it("her basışta yeni konum alır", async () => {
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(38.02));
    await render(<ListScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Konumuma göre sırala" }));
    expect(await screen.findByText("Konumunuza göre yakından uzağa sıralandı (kuş uçuşu).")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Bina adına göre sırala" }));
    await fireEvent.press(screen.getByRole("button", { name: "Konumuma göre sırala" }));
    expect(await screen.findByText("Konumunuza göre yakından uzağa sıralandı (kuş uçuşu).")).toBeOnTheScreen();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(2);
  });

  it("izin önceden verildiyse açılışta bir kez, sormadan konum alır", async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(38.02));
    await render(<ListScreen />);
    expect(await screen.findByText("Konumunuza göre yakından uzağa sıralandı (kuş uçuşu).")).toBeOnTheScreen();
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
  });

  it("konum alınamazsa bina adına göre kalır ve nedenini söyler", async () => {
    jest.mocked(Location.getCurrentPositionAsync).mockRejectedValue(new Error("konum servisi kapalı"));
    await render(<ListScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Konumuma göre sırala" }));
    const message = "Konumunuz alınamadı. Telefonun konum hizmetinin açık olduğundan emin olup tekrar deneyin.";
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.getByText("Bina adına göre sıralandı.")).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(message);
  });
});

describe("basamaksız rota ekranı", () => {
  const permission = (granted: boolean) => ({ granted }) as Location.LocationPermissionResponse;
  // Enlemde 1 m ≈ 1/111 195 derece; ağ kuzeye doğru uzanır
  const north = (m: number) => 38.02 + m / 111_195;
  const position = (m: number) =>
    ({ coords: { latitude: north(m), longitude: 32.51, accuracy: 10 } }) as Location.LocationObject;

  // giris(0, Teknoloji girişi) ── kavsak(120) ── rampa(200, hedef nokta p1)
  const network = {
    pathNodes: [
      { id: "giris", building_id: "b1", point_id: null, lat: north(0), lng: 32.51 },
      { id: "kavsak", building_id: null, point_id: null, lat: north(120), lng: 32.51 },
      { id: "rampa", building_id: null, point_id: "p1", lat: north(200), lng: 32.51 },
    ],
    pathEdges: [
      { id: "e1", from_node: "giris", to_node: "kavsak", length_m: 120, note: "Kütüphane önündeki yaya yolu boyunca" },
      { id: "e2", from_node: "kavsak", to_node: "rampa", length_m: 80, note: "Ana giriş rampasına" },
    ],
  };

  beforeEach(() => {
    mockParams.mockReturnValue({ pointId: "p1" });
    useDataStore.setState(network);
    useLocationStore.setState({ permission: "unknown", locating: false, last: null });
    jest.mocked(Location.getCurrentPositionAsync).mockReset();
    jest.mocked(Location.requestForegroundPermissionsAsync).mockClear();
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(false));
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest
      .spyOn(AccessibilityInfo, "announceForAccessibility")
      .mockClear()
      .mockImplementation(() => undefined);
  });

  it("izin önceden verildiyse konumdan rota ve numaralı adımları gösterir", async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(-40));
    await render(<RouteScreen />);
    expect(await screen.findByRole("header", { name: "Basamaksız rota · 200 metre" })).toBeOnTheScreen();
    expect(screen.getByText("Başlangıç: konumunuza en yakın yol, 40 metre ötede")).toBeOnTheScreen();
    expect(screen.getByLabelText("Adım 1: Kütüphane önündeki yaya yolu boyunca, 120 metre")).toBeOnTheScreen();
    expect(screen.getByLabelText("Adım 2: Ana giriş rampasına, 80 metre")).toBeOnTheScreen();
    expect(screen.getByLabelText("Adım 3: Varış: Ana giriş rampası")).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith("Basamaksız rota · 200 metre, 2 adım");
  });

  it("izin yoksa açılışta sormaz, seçilen binanın girişinden başlar", async () => {
    await render(<RouteScreen />);
    expect(await screen.findByRole("header", { name: "Nereden başlıyorsunuz?" })).toBeOnTheScreen();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Teknoloji Fakültesi" }));
    expect(await screen.findByText("Başlangıç: Teknoloji Fakültesi girişi")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Basamaksız rota · 200 metre" })).toBeOnTheScreen();
  });

  it("konum yol ağından uzaksa Google Haritalar'ı ve bina seçimini önerir", async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(-2000));
    await render(<RouteScreen />);
    expect(await screen.findByText(/^Kampüs yol ağından uzaktasınız/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Teknoloji Fakültesi" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /Google Haritalar'da yol tarifi al/ })).toBeOnTheScreen();
  });

  it("yol ağı boşsa kayıtlı rota olmadığını söyler", async () => {
    useDataStore.setState({ pathNodes: [], pathEdges: [] });
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(permission(true));
    jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue(position(0));
    await render(<RouteScreen />);
    expect(await screen.findByRole("header", { name: "Bu noktaya kayıtlı basamaksız rota yok." })).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith("Bu noktaya kayıtlı basamaksız rota yok.");
  });

  it("nokta detayında rota düğmesi var", async () => {
    mockParams.mockReturnValue({ id: "p1" });
    await render(<PointScreen />);
    expect(screen.getByRole("button", { name: "Basamaksız rota" })).toBeOnTheScreen();
  });
});
