import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import AdminLoginScreen from "@/app/admin/giris";
import AdminPanelScreen from "@/app/admin/index";
import { useAdminStore } from "@/lib/admin";
import type { Building, Point } from "@/lib/schemas";
import { useDataStore } from "@/store/data";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: mockReplace, canGoBack: () => true }),
  Stack: { Screen: () => null },
  Link: ({ children }: { children: unknown }) => children,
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
