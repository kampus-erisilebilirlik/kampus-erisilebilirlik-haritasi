import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from "react-native";

import { AppButton } from "@/components/AppButton";
import { AppPressable } from "@/components/AppPressable";
import { AppText } from "@/components/AppText";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { LocationPicker } from "@/components/LocationPicker";
import { SearchBar } from "@/components/SearchBar";
import { SurfaceCard, useSafeBottomPadding } from "@/components/SurfaceCard";
import { useLocation } from "@/hooks/useLocation";
import { deletePoint, savePoint } from "@/lib/admin";
import { pointStatusLabel, pointTypeLabel } from "@/lib/labels";
import {
  DIRECTIONS_MAX,
  NAME_MAX,
  draftFromPoint,
  emptyDraft,
  parsePointDraft,
  type HandrailChoice,
  type PointDraft,
  type PointDraftField,
  type TriState,
} from "@/lib/pointForm";
import { pointStatusSchema, pointTypeSchema } from "@/lib/schemas";
import { useDataStore } from "@/store/data";
import { useTheme } from "@/theme/ThemeProvider";
import { minTouchSize } from "@/theme/tokens";

const typeOptions = pointTypeSchema.options.map((value) => ({ value, label: pointTypeLabel[value] }));
const statusOptions = pointStatusSchema.options.map((value) => ({ value, label: pointStatusLabel[value] }));
const triOptions: { value: TriState; label: string }[] = [
  { value: "yes", label: "Evet" },
  { value: "no", label: "Hayır" },
  { value: "unknown", label: "Bilinmiyor" },
];
const handrailOptions: { value: HandrailChoice; label: string }[] = [
  { value: "2", label: "İki tarafta" },
  { value: "1", label: "Tek tarafta" },
  { value: "0", label: "Yok" },
  { value: "unknown", label: "Bilinmiyor" },
];

const BUILDING_RESULTS = 6;
const coordFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 6, minimumFractionDigits: 6 });

// Yönetici: nokta ekleme (parametresiz) ve düzenleme (?id=<nokta>)
export default function AdminPointFormScreen() {
  const { colors, spacing, radius, highContrast } = useTheme();
  const bottomPad = useSafeBottomPadding(spacing.xl);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const buildings = useDataStore((s) => s.buildings);
  const points = useDataStore((s) => s.points);
  const { locate, locating } = useLocation();

  const existing = id ? points.find((p) => p.id === id) : undefined;
  const isEdit = !!id;
  const [draft, setDraft] = useState<PointDraft>(() => (existing ? draftFromPoint(existing) : emptyDraft()));
  const [errors, setErrors] = useState<Partial<Record<PointDraftField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [buildingQuery, setBuildingQuery] = useState("");

  const selectedBuilding = buildings.find((b) => b.id === draft.buildingId);
  const buildingMatches = useMemo(() => {
    const q = buildingQuery.trim().toLocaleLowerCase("tr-TR");
    if (!q) return [];
    return buildings.filter((b) => b.name.toLocaleLowerCase("tr-TR").includes(q)).slice(0, BUILDING_RESULTS);
  }, [buildings, buildingQuery]);

  const update = <K extends PointDraftField>(field: K, value: PointDraft[K]) => {
    setDraft((d) => ({ ...d, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const setLocation = (lat: number, lng: number) => {
    setDraft((d) => ({ ...d, lat, lng }));
    setErrors((e) => ({ ...e, lat: undefined }));
  };

  const handleUseMyLocation = async () => {
    const res = await locate();
    if (res.ok) {
      setLocation(res.position.latitude, res.position.longitude);
      AccessibilityInfo.announceForAccessibility("Konum bulunduğunuz yer olarak ayarlandı");
      return;
    }
    const msg = res.reason === "denied" ? "Konum izni verilmedi." : "Konum alınamadı, haritadan seçin.";
    setFormError(msg);
    AccessibilityInfo.announceForAccessibility(msg);
  };

  const handleSelectBuilding = (buildingId: string | null) => {
    update("buildingId", buildingId);
    setBuildingQuery("");
    const building = buildings.find((b) => b.id === buildingId);
    // Yeni noktada konum seçilmediyse bina konumu başlangıç olur
    if (building && draft.lat === null) setLocation(building.lat, building.lng);
    AccessibilityInfo.announceForAccessibility(building ? `Bina: ${building.name}` : "Binasız nokta seçildi");
  };

  const handleSave = async () => {
    if (saving) return;
    setFormError(null);
    const parsed = parsePointDraft(draft, id ?? null);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      const msg = "Formda düzeltilmesi gereken alanlar var.";
      setFormError(msg);
      AccessibilityInfo.announceForAccessibility(`${msg} ${Object.values(parsed.errors).join(" ")}`);
      return;
    }
    setSaving(true);
    try {
      await savePoint(parsed.args);
      AccessibilityInfo.announceForAccessibility(isEdit ? "Nokta güncellendi" : "Nokta eklendi");
      router.back();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Nokta kaydedilemedi.";
      setFormError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id || saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await deletePoint(id);
      AccessibilityInfo.announceForAccessibility("Nokta silindi");
      router.back();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Nokta silinemedi.";
      setFormError(msg);
      AccessibilityInfo.announceForAccessibility(msg);
    } finally {
      setSaving(false);
    }
  };

  const title = isEdit ? "Noktayı düzenle" : "Yeni nokta";

  if (isEdit && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: spacing.md }}>
        <Stack.Screen options={{ title }} />
        <SurfaceCard>
          <AppText variant="heading">Nokta bulunamadı</AppText>
          <AppText muted>Silinmiş olabilir. Listeye dönüp yenileyin.</AppText>
          <AppButton label="Geri dön" variant="secondary" onPress={() => router.back()} />
        </SurfaceCard>
      </View>
    );
  }

  const inputStyle = (field: PointDraftField, multiline = false) => ({
    minHeight: multiline ? minTouchSize * 2 : minTouchSize,
    borderWidth: errors[field] ? 2 : highContrast ? 2 : 1.5,
    borderColor: errors[field] ? colors.status.broken : colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: multiline ? spacing.sm : 0,
    color: colors.text,
    fontSize: 16,
    textAlignVertical: multiline ? ("top" as const) : ("center" as const),
  });

  const field = (
    name: PointDraftField & ("name" | "floor" | "verbalDirections" | "rampSlopePct" | "rampWidthCm" | "rampLengthCm" | "rampRiseCm"),
    label: string,
    opts: { keyboardType?: KeyboardTypeOptions; multiline?: boolean; maxLength?: number; hint?: string } = {},
  ) => (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label" style={{ color: colors.textMuted }}>
        {label}
      </AppText>
      <TextInput
        value={draft[name]}
        onChangeText={(t) => update(name, t)}
        accessibilityLabel={errors[name] ? `${label}, hata: ${errors[name]}` : label}
        accessibilityHint={opts.hint}
        keyboardType={opts.keyboardType}
        multiline={opts.multiline}
        maxLength={opts.maxLength}
        editable={!saving}
        placeholderTextColor={colors.textMuted}
        style={inputStyle(name, opts.multiline)}
      />
      {opts.hint && (
        <AppText variant="label" muted style={{ fontWeight: "400" }}>
          {opts.hint}
        </AppText>
      )}
      {errors[name] && (
        <AppText variant="label" style={{ color: colors.status.broken }}>
          {errors[name]}
        </AppText>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.surface }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Stack.Screen options={{ title }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md, paddingBottom: bottomPad }}
      >
        <SurfaceCard>
          <AppText variant="heading">Temel bilgiler</AppText>
          <ChoiceGroup label="Tür" options={typeOptions} value={draft.type} onChange={(v) => update("type", v)} disabled={saving} />
          {field("name", "Nokta adı", { maxLength: NAME_MAX })}
          <ChoiceGroup
            label="Durum"
            options={statusOptions}
            value={draft.status}
            onChange={(v) => update("status", v)}
            disabled={saving}
          />
          {field("floor", "Kat", { keyboardType: "numbers-and-punctuation", hint: "Zemin kat 0, bodrum -1. Açık alanda boş bırakın." })}
        </SurfaceCard>

        <SurfaceCard>
          <AppText variant="heading">Bina</AppText>
          <AppText accessibilityLiveRegion="polite">
            {selectedBuilding ? `Seçili: ${selectedBuilding.name}` : "Seçili: Binasız (açık alan)"}
          </AppText>
          <SearchBar
            value={buildingQuery}
            onChangeText={setBuildingQuery}
            placeholder="Bina adı yazın…"
            accessibilityLabel="Bina ara"
          />
          {buildingMatches.map((b) => (
            <AppPressable
              key={b.id}
              onPress={() => handleSelectBuilding(b.id)}
              accessibilityRole="button"
              accessibilityLabel={`${b.name} binasını seç`}
              style={({ pressed }) => ({
                minHeight: minTouchSize,
                justifyContent: "center",
                paddingHorizontal: spacing.sm,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <AppText>{b.name}</AppText>
            </AppPressable>
          ))}
          {buildingQuery.trim() !== "" && buildingMatches.length === 0 && (
            <AppText muted>Bu adla bina bulunamadı.</AppText>
          )}
          {draft.buildingId !== null && (
            <AppButton
              label="Binasız yap (açık alan)"
              variant="secondary"
              disabled={saving}
              onPress={() => handleSelectBuilding(null)}
            />
          )}
        </SurfaceCard>

        <SurfaceCard>
          <AppText variant="heading">Konum</AppText>
          <AppText variant="label" muted style={{ fontWeight: "400" }}>
            Haritaya dokunun ya da işareti sürükleyin. Noktanın yanındaysanız konumunuzu kullanın.
          </AppText>
          <LocationPicker
            value={draft.lat !== null && draft.lng !== null ? { latitude: draft.lat, longitude: draft.lng } : null}
            onChange={(c) => setLocation(c.latitude, c.longitude)}
          />
          <AppText accessibilityLiveRegion="polite">
            {draft.lat !== null && draft.lng !== null
              ? `Enlem ${coordFormatter.format(draft.lat)}, boylam ${coordFormatter.format(draft.lng)}`
              : "Konum seçilmedi"}
          </AppText>
          {errors.lat && (
            <AppText variant="label" style={{ color: colors.status.broken }}>
              {errors.lat}
            </AppText>
          )}
          <AppButton
            label={locating ? "Konum alınıyor…" : "Bulunduğum konumu kullan"}
            icon="locate-outline"
            variant="secondary"
            disabled={locating || saving}
            onPress={() => void handleUseMyLocation()}
          />
        </SurfaceCard>

        <SurfaceCard>
          <AppText variant="heading">Tarif</AppText>
          {field("verbalDirections", "Sözlü tarif", {
            multiline: true,
            maxLength: DIRECTIONS_MAX,
            hint: "Görme engelli kullanıcı için: ör. Ana girişten girince sağda, 10 adım.",
          })}
          <ChoiceGroup
            label="Hissedilebilir yüzey (kılavuz iz) var mı?"
            options={triOptions}
            value={draft.tactilePaving}
            onChange={(v) => update("tactilePaving", v)}
            disabled={saving}
          />
        </SurfaceCard>

        {draft.type === "ramp" && (
          <SurfaceCard>
            <AppText variant="heading">Rampa ölçümleri</AppText>
            {field("rampSlopePct", "Eğim (%)", { keyboardType: "decimal-pad" })}
            {field("rampWidthCm", "Genişlik (cm)", { keyboardType: "number-pad" })}
            {field("rampLengthCm", "Uzunluk (cm)", { keyboardType: "number-pad" })}
            {field("rampRiseCm", "Toplam yükselme (cm)", { keyboardType: "number-pad" })}
            <ChoiceGroup
              label="Korkuluk"
              options={handrailOptions}
              value={draft.rampHandrail}
              onChange={(v) => update("rampHandrail", v)}
              disabled={saving}
            />
            <ChoiceGroup
              label="TS 9111'e uygun mu?"
              options={triOptions}
              value={draft.ts9111Compliant}
              onChange={(v) => update("ts9111Compliant", v)}
              disabled={saving}
            />
          </SurfaceCard>
        )}

        {formError && (
          <View
            accessibilityLiveRegion="assertive"
            style={{
              padding: spacing.sm + 4,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: colors.status.broken,
              backgroundColor: colors.surface,
            }}
          >
            <AppText variant="label" style={{ color: colors.status.broken }}>
              {formError}
            </AppText>
          </View>
        )}

        <AppButton
          label={saving ? "Kaydediliyor…" : isEdit ? "Değişiklikleri kaydet" : "Noktayı ekle"}
          icon="save-outline"
          disabled={saving}
          accessibilityState={{ disabled: saving, busy: saving }}
          onPress={() => void handleSave()}
        />

        {isEdit &&
          (confirmDelete ? (
            <SurfaceCard>
              <AppText style={{ fontWeight: "600" }}>
                {`"${existing?.name ?? ""}" silinsin mi? Bu noktaya gelen bildirimler de silinir, geri alınamaz.`}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <AppButton
                  label={saving ? "Siliniyor…" : "Evet, sil"}
                  disabled={saving}
                  onPress={() => void handleDelete()}
                  style={{ flexGrow: 1, flexBasis: 140 }}
                />
                <AppButton
                  label="Vazgeç"
                  variant="secondary"
                  disabled={saving}
                  onPress={() => setConfirmDelete(false)}
                  style={{ flexGrow: 1, flexBasis: 120 }}
                />
              </View>
            </SurfaceCard>
          ) : (
            <AppButton
              label="Noktayı sil"
              icon="trash-outline"
              variant="secondary"
              disabled={saving}
              onPress={() => setConfirmDelete(true)}
            />
          ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
