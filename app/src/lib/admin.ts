import { create } from "zustand";

import type { PointStatus } from "./schemas";
import { getSupabase } from "./supabase";
import { useDataStore } from "@/store/data";

export type PendingReport = {
  id: string;
  point_id: string;
  reported_status: PointStatus;
  description: string;
  created_at: string;
};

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
  const { data, error } = await supabase
    .from("issue_reports")
    .select("id, point_id, reported_status, description, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Bildirimler alınamadı.");
  return data ?? [];
}

// Onaylanan bildirim noktanın durumunu günceller ve mağaza verisini yeniler
export async function approveReport(report: PendingReport): Promise<void> {
  const supabase = getSupabase();
  const { error: pointErr } = await supabase
    .from("points")
    .update({ status: report.reported_status })
    .eq("id", report.point_id);
  if (pointErr) throw new Error("Nokta durumu güncellenemedi.");

  const { error: reportErr } = await supabase
    .from("issue_reports")
    .update({ status: "approved" })
    .eq("id", report.id);
  if (reportErr) throw new Error("Bildirim durumu güncellenemedi.");

  await useDataStore.getState().load();
}

// Reddedilen bildirim noktanın durumunu değiştirmez
export async function rejectReport(reportId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("issue_reports").update({ status: "rejected" }).eq("id", reportId);
  if (error) throw new Error("Bildirim reddedilemedi.");
}

export async function updatePointStatus(pointId: string, status: PointStatus): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("points").update({ status }).eq("id", pointId);
  if (error) throw new Error("Nokta durumu kaydedilemedi.");
  await useDataStore.getState().load();
}

export async function fetchUsageStats(): Promise<{ opens: DailyOpenRow[]; qrVisits: QrVisitRow[] }> {
  const supabase = getSupabase();
  const [opensRes, qrRes] = await Promise.all([
    supabase.from("daily_opens").select("day, count").order("day", { ascending: false }).limit(14),
    supabase.from("qr_visits").select("day, slug, count").order("day", { ascending: false }).limit(30),
  ]);
  if (opensRes.error) throw new Error("Kullanım istatistikleri alınamadı.");
  return {
    opens: opensRes.data ?? [],
    qrVisits: qrRes.data ?? [],
  };
}
