import { create } from "zustand";

import type { SavePointArgs } from "./pointForm";
import type { PointStatus } from "./schemas";
import { getSupabase } from "./supabase";
import { useDataStore } from "@/store/data";

export type PendingReport = {
  id: string;
  point_id: string;
  reported_status: PointStatus;
  description: string;
  created_at: string;
  // Aynı noktaya son 7 günde gelen bildirim sayısı (bu bildirim dahil); birden fazlaysa güvenilirlik sinyali
  recent_count: number;
};

export type AdminStats = {
  opens: number;
  pending: number;
  approved: number;
  rejected: number;
};

export const STATS_DAYS = 30;

export type DailyOpenRow = {
  day: string;
  count: number;
};

export type QrVisitRow = {
  day: string;
  slug: string;
  count: number;
};

type AdminSessionState = {
  isAdmin: boolean;
  email: string | null;
  checked: boolean;
  refreshSession: () => Promise<boolean>;
  setSignedOut: () => void;
};

export const useAdminStore = create<AdminSessionState>((set) => ({
  isAdmin: false,
  email: null,
  checked: false,
  refreshSession: async () => {
    try {
      const supabase = getSupabase();
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        set({ isAdmin: false, email: null, checked: true });
        return false;
      }
      const { data: adminRow, error } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error || !adminRow) {
        set({ isAdmin: false, email: null, checked: true });
        return false;
      }
      set({ isAdmin: true, email: user.email ?? null, checked: true });
      return true;
    } catch {
      set({ isAdmin: false, email: null, checked: true });
      return false;
    }
  },
  setSignedOut: () => set({ isAdmin: false, email: null, checked: true }),
}));

export async function signInAdmin(
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    return { ok: false, message: "E-posta ve şifre alanlarını doldurun." };
  }

  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: trimmedEmail,
    password,
  });

  if (error || !data.user) {
    const msg = error?.message?.toLowerCase() ?? "";
    if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
      return { ok: false, message: "E-posta veya şifre hatalı." };
    }
    return { ok: false, message: "Giriş yapılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin." };
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    await supabase.auth.signOut();
    useAdminStore.getState().setSignedOut();
    return { ok: false, message: "Bu hesap için yönetici yetkisi tanımlı değil." };
  }

  await useAdminStore.getState().refreshSession();
  return { ok: true };
}

export async function signOutAdmin(): Promise<void> {
  const supabase = getSupabase();
  await supabase.auth.signOut();
  useAdminStore.getState().setSignedOut();
}

export async function fetchPendingReports(): Promise<PendingReport[]> {
  const supabase = getSupabase();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [pendingRes, recentRes] = await Promise.all([
    supabase
      .from("issue_reports")
      .select("id, point_id, reported_status, description, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase.from("issue_reports").select("point_id").gte("created_at", since),
  ]);
  if (pendingRes.error) throw new Error("Bildirimler alınamadı.");
  const recent = new Map<string, number>();
  for (const row of recentRes.data ?? []) {
    recent.set(row.point_id, (recent.get(row.point_id) ?? 0) + 1);
  }
  return (pendingRes.data ?? []).map((r) => ({ ...r, recent_count: Math.max(1, recent.get(r.point_id) ?? 0) }));
}

// RPC hata kodunu yöneticiye gösterilecek metne çevirir
function reportActionError(message: string, fallback: string): Error {
  if (message === "not_pending") return new Error("Bu bildirim zaten işlenmiş, listeden kaldırıldı.");
  if (message === "forbidden") return new Error("Yönetici yetkiniz yok. Yeniden giriş yapın.");
  return new Error(fallback);
}

// Onay tek transaction'da (approve_report RPC): bildirim onaylanır ve nokta bildirilen duruma çekilir
export async function approveReport(report: PendingReport): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("approve_report", { p_report_id: report.id });
  if (error) throw reportActionError(error.message, "Onaylama başarısız oldu.");
  await useDataStore.getState().load();
}

// Reddedilen bildirim noktanın durumunu değiştirmez
export async function rejectReport(reportId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("reject_report", { p_report_id: reportId });
  if (error) throw reportActionError(error.message, "Bildirim reddedilemedi.");
}

export async function updatePointStatus(pointId: string, status: PointStatus): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("points").update({ status }).eq("id", pointId);
  if (error) throw new Error("Nokta durumu kaydedilemedi.");
  await useDataStore.getState().load();
}

// admin_save_point / admin_delete_point RPC hata kodları
function pointActionError(message: string, fallback: string): Error {
  if (message === "forbidden") return new Error("Yönetici yetkiniz yok. Yeniden giriş yapın.");
  if (message === "not_found") return new Error("Nokta bulunamadı, başka bir yönetici silmiş olabilir.");
  if (message === "invalid_name") return new Error("Nokta adı boş olamaz.");
  if (message === "invalid_location") return new Error("Konum geçersiz. Haritada yeniden seçin.");
  if (message === "invalid_building") return new Error("Seçilen bina bulunamadı. Listeyi yenileyip tekrar seçin.");
  return new Error(fallback);
}

// Ekleme ve düzenleme tek RPC'de (p_id null: yeni nokta); kayıttan sonra uygulama verisi yenilenir
export async function savePoint(args: SavePointArgs): Promise<string> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc("admin_save_point", args);
  if (error || !data) throw pointActionError(error?.message ?? "", "Nokta kaydedilemedi. İnternet bağlantınızı kontrol edin.");
  await useDataStore.getState().load();
  return data;
}

export async function deletePoint(pointId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc("admin_delete_point", { p_id: pointId });
  if (error) throw pointActionError(error.message, "Nokta silinemedi.");
  await useDataStore.getState().load();
}

export async function fetchUsageStats(): Promise<{
  stats: AdminStats | null;
  opens: DailyOpenRow[];
  qrVisits: QrVisitRow[];
}> {
  const supabase = getSupabase();
  const [statsRes, opensRes, qrRes] = await Promise.all([
    supabase.rpc("admin_stats", { p_days: STATS_DAYS }),
    supabase.from("daily_opens").select("day, count").order("day", { ascending: false }).limit(STATS_DAYS),
    supabase.from("qr_visits").select("day, slug, count").order("day", { ascending: false }).limit(STATS_DAYS),
  ]);
  if (opensRes.error) throw new Error("Kullanım istatistikleri alınamadı.");
  return {
    stats: statsRes.error ? null : (statsRes.data?.[0] ?? null),
    opens: opensRes.data ?? [],
    qrVisits: qrRes.data ?? [],
  };
}
