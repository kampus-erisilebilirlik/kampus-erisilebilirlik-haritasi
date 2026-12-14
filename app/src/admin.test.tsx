import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import AdminLoginScreen from "@/app/admin/giris";
import AdminPanelScreen from "@/app/admin/index";
import AdminPointFormScreen from "@/app/admin/nokta";
import { useAdminStore } from "@/lib/admin";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { id?: string } = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: mockPush, replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock("react-native-maps", () => ({
  __esModule: true,
  default: () => null,
  Marker: () => null,
  PROVIDER_GOOGLE: "google",
}));
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const mockSignIn = jest.fn();
const mockGetSession = jest.fn();
const mockSignOut = jest.fn();
const mockPointUpdateEq = jest.fn();
const mockReportUpdateEq = jest.fn();
const mockRpc = jest.fn();

const sampleReport = {
  id: "r1",
  point_id: "p1",
  reported_status: "broken" as const,
  description: "2. katta durmuyor, kapı açılmıyor.",
  created_at: "2026-10-25T11:20:00Z",
};

jest.mock("@/lib/supabase", () => ({
  getSupabase: () => ({
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
      getSession: () => mockGetSession(),
      signOut: () => mockSignOut(),
    },
    rpc: (fn: string, args: unknown) => mockRpc(fn, args),
    from: (table: string) => {
      if (table === "admins") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { user_id: "u-admin" }, error: null }),
            }),
          }),
        };
      }
      if (table === "issue_reports") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: [sampleReport], error: null }),
            }),
            gte: async () => ({ data: [{ point_id: "p1" }, { point_id: "p1" }, { point_id: "p2" }], error: null }),
          }),
          update: (payload: unknown) => ({
            eq: async (col: string, id: string) => {
              mockReportUpdateEq(payload, col, id);
              return { error: null };
            },
          }),
        };
      }
      if (table === "points") {
        return {
          update: (payload: unknown) => ({
            eq: async (col: string, id: string) => {
              mockPointUpdateEq(payload, col, id);
              return { error: null };
            },
          }),
        };
      }
      if (table === "daily_opens") {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({ data: [{ day: "2026-10-25", count: 42 }], error: null }),
            }),
          }),
        };
      }
      if (table === "qr_visits") {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [{ day: "2026-10-25", slug: "merkez-kutuphane", count: 9 }],
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    },
  }),
}));

const building: Building = {
  id: "b1",
  slug: "merkez-kutuphane",
  name: "Merkezi Kütüphane",
  summary: "",
  score: "green",
  lat: 38.02,
  lng: 32.51,
  updated_at: "2026-10-20T10:00:00Z",
};

const elevator: Point = {
  id: "p1",
  building_id: "b1",
  type: "elevator",
  name: "Ana Asansör",
  status: "working",
  floor: 0,
  lat: 38.02,
  lng: 32.51,
  photo_path: null,
  verbal_directions: "",
  ramp_slope_pct: null,
  ramp_width_cm: null,
  ramp_has_handrail: null,
  has_tactile_paving: null,
  ts9111_compliant: null,
  updated_at: "2026-10-25T09:00:00Z",
};

beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockParams = {};
  mockSignIn.mockReset();
  mockGetSession.mockReset();
  mockSignOut.mockReset();
  mockPointUpdateEq.mockReset();
  mockReportUpdateEq.mockReset();
  mockRpc.mockReset();
  mockRpc.mockImplementation(async (fn: string) =>
    fn === "admin_stats"
      ? { data: [{ opens: 120, pending: 1, approved: 4, rejected: 2 }], error: null }
      : { data: null, error: null },
  );
  useAdminStore.setState({ isAdmin: false, email: null, checked: false });
  useDataStore.setState({
    buildings: [building],
    points: [elevator],
    status: "ready",
    load: jest.fn().mockResolvedValue(undefined),
  });
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockClear()
    .mockImplementation(() => undefined);
});

describe("yönetici girişi ve paneli (#5)", () => {
  it("boş formda uyarı verir, geçerli girişte panele yönlendirir", async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    await render(<AdminLoginScreen />);

    await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));
    expect(await screen.findByText("E-posta ve şifre alanlarını doldurun.")).toBeOnTheScreen();

    mockSignIn.mockResolvedValue({ data: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } }, error: null });
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } } } });

    await fireEvent.changeText(screen.getByLabelText("E-posta"), "birim@selcuk.edu.tr");
    await fireEvent.changeText(screen.getByLabelText("Şifre"), "gizli123");
    await fireEvent.press(screen.getByRole("button", { name: "Giriş yap" }));

    expect(mockReplace).toHaveBeenCalledWith("/admin");
  });

  it("onaylanmadan nokta durumunu değiştirmez, onay tek RPC ile yapılır", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } } } });
    await render(<AdminPanelScreen />);

    expect(await screen.findByText('"2. katta durmuyor, kapı açılmıyor."')).toBeOnTheScreen();
    expect(screen.getByLabelText("Bildirilen durum: Arızalı")).toBeOnTheScreen();
    expect(screen.getByText("Bu noktaya son 7 günde 2 bildirim geldi")).toBeOnTheScreen();

    // İlk Onayla basışı yalnızca onay kutusunu açar; veritabanında nokta henüz değişmez
    await fireEvent.press(screen.getByRole("button", { name: "Ana Asansör bildirimini onayla" }));
    expect(mockRpc).not.toHaveBeenCalledWith("approve_report", expect.anything());
    expect(screen.getByText(/Onaylanmayan bildirim nokta durumunu değiştirmez/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Evet, onayla" }));
    expect(await screen.findByText("Bekleyen bildirim yok")).toBeOnTheScreen();
    expect(mockRpc).toHaveBeenCalledWith("approve_report", { p_report_id: "r1" });
    expect(mockPointUpdateEq).not.toHaveBeenCalled();
    expect(mockReportUpdateEq).not.toHaveBeenCalled();
  });

  it("reddedilen bildirim nokta durumuna dokunmaz ve Kullanım sekmesi istatistikleri gösterir", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } } } });
    await render(<AdminPanelScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Ana Asansör bildirimini reddet" }));
    expect(await screen.findByText("Bekleyen bildirim yok")).toBeOnTheScreen();
    expect(mockRpc).toHaveBeenCalledWith("reject_report", { p_report_id: "r1" });
    expect(mockPointUpdateEq).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("tab", { name: "Kullanım" }));
    expect(screen.getByLabelText("Uygulama açılışı: 120")).toBeOnTheScreen();
    expect(screen.getByLabelText("Onaylanan bildirim: 4")).toBeOnTheScreen();
    expect(screen.getByLabelText("25 Ekim 2026: 42 açılış")).toBeOnTheScreen();
    expect(screen.getByLabelText("Merkezi Kütüphane (25 Ekim 2026): 9 ziyaret")).toBeOnTheScreen();
  });

  it("başka yöneticinin işlediği bildirim hata mesajıyla listeden kalkar", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } } } });
    mockRpc.mockImplementation(async (fn: string) =>
      fn === "reject_report" ? { data: null, error: { message: "not_pending" } } : { data: [], error: null },
    );
    await render(<AdminPanelScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Ana Asansör bildirimini reddet" }));
    expect(await screen.findByText("Bu bildirim zaten işlenmiş, listeden kaldırıldı.")).toBeOnTheScreen();
    expect(screen.getByText("Bekleyen bildirim yok")).toBeOnTheScreen();
  });
});

describe("yönetici nokta ekleme/düzenleme", () => {
  it("Noktalar sekmesinden yeni nokta ve düzenleme formuna gider", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: "u-admin", email: "birim@selcuk.edu.tr" } } } });
    await render(<AdminPanelScreen />);

    await fireEvent.press(await screen.findByRole("tab", { name: "Noktalar" }));
    await fireEvent.press(screen.getByRole("button", { name: "Yeni nokta ekle" }));
    expect(mockPush).toHaveBeenCalledWith("/admin/nokta");

    await fireEvent.press(screen.getByRole("button", { name: "Ana Asansör noktasını düzenle" }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/admin/nokta", params: { id: "p1" } });
  });

  it("eksik formu göndermez, alan hatalarını gösterir", async () => {
    await render(<AdminPointFormScreen />);

    await fireEvent.press(screen.getByRole("button", { name: "Noktayı ekle" }));
    expect(screen.getByText("Formda düzeltilmesi gereken alanlar var.")).toBeOnTheScreen();
    expect(screen.getByText("Nokta adı boş olamaz.")).toBeOnTheScreen();
    expect(screen.getByText("Haritada konum seçin.")).toBeOnTheScreen();
    expect(mockRpc).not.toHaveBeenCalledWith("admin_save_point", expect.anything());
  });

  it("yeni noktada bina seçilince konum binadan gelir ve kayıt RPC ile yapılır", async () => {
    mockRpc.mockResolvedValue({ data: "p-new", error: null });
    await render(<AdminPointFormScreen />);

    await fireEvent.press(screen.getByRole("radio", { name: "Engelli tuvaleti" }));
    await fireEvent.changeText(screen.getByLabelText("Nokta adı"), "Zemin kat tuvaleti");
    await fireEvent.changeText(screen.getByLabelText("Bina ara"), "kütüp");
    await fireEvent.press(screen.getByRole("button", { name: "Merkezi Kütüphane binasını seç" }));
    expect(screen.getByText("Seçili: Merkezi Kütüphane")).toBeOnTheScreen();
    // Rampa alanları yalnızca rampa türünde görünür
    expect(screen.queryByLabelText("Eğim (%)")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Noktayı ekle" }));
    expect(mockRpc).toHaveBeenCalledWith(
      "admin_save_point",
      expect.objectContaining({
        p_id: null,
        p_type: "toilet",
        p_name: "Zemin kat tuvaleti",
        p_building_id: "b1",
        p_lat: 38.02,
        p_lng: 32.51,
      }),
    );
    expect(mockBack).toHaveBeenCalled();
  });

  it("düzenlemede var olan değerler gelir; sunucu hatası formda gösterilir", async () => {
    mockParams = { id: "p1" };
    mockRpc.mockResolvedValue({ data: null, error: { message: "not_found" } });
    await render(<AdminPointFormScreen />);

    expect(screen.getByLabelText("Nokta adı").props.value).toBe("Ana Asansör");
    expect(screen.getByRole("radio", { name: "Asansör" })).toBeChecked();

    await fireEvent.changeText(screen.getByLabelText("Nokta adı"), "Ana Asansör (doğu)");
    await fireEvent.press(screen.getByRole("button", { name: "Değişiklikleri kaydet" }));
    expect(mockRpc).toHaveBeenCalledWith(
      "admin_save_point",
      expect.objectContaining({ p_id: "p1", p_name: "Ana Asansör (doğu)", p_type: "elevator" }),
    );
    expect(await screen.findByText("Nokta bulunamadı, başka bir yönetici silmiş olabilir.")).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it("silme onay ister, onaydan sonra RPC çağrılır", async () => {
    mockParams = { id: "p1" };
    await render(<AdminPointFormScreen />);

    await fireEvent.press(screen.getByRole("button", { name: "Noktayı sil" }));
    expect(mockRpc).not.toHaveBeenCalledWith("admin_delete_point", expect.anything());
    expect(screen.getByText(/silinsin mi\? Bu noktaya gelen bildirimler de silinir/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Evet, sil" }));
    expect(mockRpc).toHaveBeenCalledWith("admin_delete_point", { p_id: "p1" });
    expect(mockBack).toHaveBeenCalled();
  });
});
