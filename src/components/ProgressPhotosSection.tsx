import React, { useMemo, useState } from 'react';
import {
  Camera,
  Trash2,
  Save,
  Check,
  X,
  Columns2,
  Loader2,
  ImagePlus,
  Lock,
  CalendarClock,
} from 'lucide-react';
import type { PhotoAngle, ProgressPhotoEntry } from '../types';
import { formatFullDateTr, getTodayDateString } from '../utils/date';
import { compressImageToDataUrl } from '../utils/image';
import { getPhotoScheduleStatus } from '../utils/photoSchedule';
import {
  deleteProgressPhotoEntry,
  saveProgressPhotoEntry,
} from '../services/firestoreService';

interface ProgressPhotosSectionProps {
  uid: string;
  entries: ProgressPhotoEntry[];
}

const ANGLES: { key: PhotoAngle; label: string }[] = [
  { key: 'front', label: 'Önden' },
  { key: 'side', label: 'Yandan' },
  { key: 'back', label: 'Arkadan' },
];

export const ProgressPhotosSection: React.FC<ProgressPhotosSectionProps> = ({
  uid,
  entries,
}) => {
  const [date, setDate] = useState(getTodayDateString());
  const [weightKg, setWeightKg] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<Partial<Record<PhotoAngle, string>>>({});
  const [compressingAngle, setCompressingAngle] = useState<PhotoAngle | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Lightbox preview
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Side-by-side comparison
  const [compareMode, setCompareMode] = useState(false);
  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');

  const schedule = useMemo(() => getPhotoScheduleStatus(entries), [entries]);

  const leftEntry = useMemo(
    () => entries.find((e) => e.id === compareLeftId) ?? entries[1] ?? entries[0],
    [entries, compareLeftId]
  );
  const rightEntry = useMemo(
    () => entries.find((e) => e.id === compareRightId) ?? entries[0],
    [entries, compareRightId]
  );

  const handleFileChange = async (
    angle: PhotoAngle,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setCompressingAngle(angle);
    try {
      const compressed = await compressImageToDataUrl(file, 900, 0.72);
      setPhotos((prev) => ({ ...prev, [angle]: compressed }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Fotoğraf işlenemedi.');
    } finally {
      setCompressingAngle(null);
    }
  };

  const handleSaveWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photos.front && !photos.side && !photos.back) {
      setError('En az bir açıdan fotoğraf yükleyin.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const parsedWeight = parseFloat(weightKg);
      const entry: ProgressPhotoEntry = {
        id: date,
        date,
        ...( !isNaN(parsedWeight) && parsedWeight > 0 ? { weightKg: parsedWeight } : {} ),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(photos.front ? { front: photos.front } : {}),
        ...(photos.side ? { side: photos.side } : {}),
        ...(photos.back ? { back: photos.back } : {}),
        updatedAt: Date.now(),
      };
      await saveProgressPhotoEntry(uid, entry);
      setPhotos({});
      setWeightKg('');
      setNote('');
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Fotoğraflar kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Schedule Status Banner */}
      {schedule.hasInitialUpload && (
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            schedule.isWindowOpen
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-zinc-800 bg-zinc-900/70 text-zinc-300'
          }`}
        >
          <div className="flex items-start gap-3">
            {schedule.isWindowOpen ? (
              <CalendarClock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Lock className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-white">
                {schedule.isWindowOpen
                  ? schedule.hasUploadedThisWindow
                    ? 'Bu haftanın form fotoğrafı yüklendi'
                    : schedule.isGraceDay
                    ? 'Fotoğraf Yükleme Penceresi Açık (Son Gün)'
                    : 'Haftalık Form Fotoğrafı Günü Geldi!'
                  : 'Fotoğraf Yükleme Penceresi Kapalı'}
              </p>
              <p className="text-xs text-zinc-400">
                İlk yükleme: {formatFullDateTr(schedule.firstUploadDate!)} •{' '}
                {schedule.isWindowOpen
                  ? schedule.isGraceDay
                    ? 'Yükleme gününün ertesi günü olduğu için bugün de açık, yarın otomatik kapanacak.'
                    : 'Yükleme günü ve ertesi gün (2 gün) boyunca açıktır.'
                  : `Bir sonraki yükleme günü: ${formatFullDateTr(
                      schedule.nextUploadDate!
                    )} (${schedule.daysUntilNext} gün kaldı).`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Upload Form (Only open on initial setup OR during the 2-day weekly window) */}
      {schedule.isWindowOpen && (
      <form
        onSubmit={handleSaveWeek}
        className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-semibold text-base text-white">
                Haftalık Form Fotoğrafı Ekle
              </h3>
              <p className="text-xs text-zinc-400">
                Fotoğraflar cihazda otomatik sıkıştırılarak doğrudan Firestore'a kaydedilir.
              </p>
            </div>
          </div>

          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-full px-3 py-1">
              <Check className="w-3.5 h-3.5" />
              Kaydedildi
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Tarih</label>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Kilo (kg, opsiyonel)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="73.0"
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Not (opsiyonel)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Örn. 4. hafta sabah aç karnına"
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            />
          </div>
        </div>

        {/* 3 Angle Upload Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {ANGLES.map(({ key, label }) => {
            const preview = photos[key];
            const isCompressing = compressingAngle === key;
            return (
              <div
                key={key}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">{label}</span>
                  {preview && (
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => ({ ...prev, [key]: undefined }))
                      }
                      className="text-xs text-zinc-500 hover:text-rose-400"
                    >
                      Kaldır
                    </button>
                  )}
                </div>

                {preview ? (
                  <img
                    src={preview}
                    alt={label}
                    className="w-full h-52 object-cover rounded-lg border border-zinc-800"
                  />
                ) : (
                  <label className="h-52 rounded-lg border-2 border-dashed border-zinc-800 hover:border-emerald-500/50 flex flex-col items-center justify-center gap-2 cursor-pointer text-zinc-500 hover:text-emerald-400 transition-colors">
                    {isCompressing ? (
                      <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                    ) : (
                      <ImagePlus className="w-7 h-7" />
                    )}
                    <span className="text-xs font-medium">
                      {isCompressing ? 'Sıkıştırılıyor...' : `${label} Fotoğraf Seç`}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileChange(key, e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            );
          })}
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || compressingAngle !== null}
          className="min-h-[46px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Kaydediliyor...' : 'Haftalık Kaydı Kaydet'}
        </button>
      </form>
      )}

      {/* Compare Toggle */}
      {entries.length >= 2 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setCompareMode((m) => !m)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border flex items-center gap-2 transition-colors ${
              compareMode
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            <Columns2 className="w-4 h-4" />
            {compareMode ? 'Karşılaştırmayı Kapat' : 'İki Haftayı Yan Yana Karşılaştır'}
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison View */}
      {compareMode && entries.length >= 2 && leftEntry && rightEntry && (
        <div className="rounded-2xl border border-sky-500/30 bg-zinc-900/80 p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={leftEntry.id}
              onChange={(e) => setCompareLeftId(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            >
              {entries.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {formatFullDateTr(ent.date)}
                  {ent.weightKg ? ` (${ent.weightKg} kg)` : ''}
                </option>
              ))}
            </select>

            <select
              value={rightEntry.id}
              onChange={(e) => setCompareRightId(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            >
              {entries.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {formatFullDateTr(ent.date)}
                  {ent.weightKg ? ` (${ent.weightKg} kg)` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {ANGLES.map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <p className="text-xs font-semibold text-zinc-400">{label}</p>
                <div className="grid grid-cols-2 gap-3">
                  {[leftEntry, rightEntry].map((ent, idx) => {
                    const url = ent[key];
                    return url ? (
                      <img
                        key={`${ent.id}-${idx}`}
                        src={url}
                        alt={`${ent.date} ${label}`}
                        onClick={() => setLightboxUrl(url)}
                        className="w-full h-56 sm:h-72 object-cover rounded-xl border border-zinc-800 cursor-pointer"
                      />
                    ) : (
                      <div
                        key={`${ent.id}-${idx}`}
                        className="w-full h-56 sm:h-72 rounded-xl border border-dashed border-zinc-800 flex items-center justify-center text-xs text-zinc-600"
                      >
                        Fotoğraf yok
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weekly Archive List */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-zinc-300">
          Form Fotoğrafı Arşivi ({entries.length})
        </h3>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-500">
            Henüz form fotoğrafı yüklenmemiş. İlk haftalık kaydını yukarıdan ekleyebilirsin.
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">
                      {formatFullDateTr(entry.date)}
                    </span>
                    {entry.weightKg !== undefined && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                        {entry.weightKg} kg
                      </span>
                    )}
                  </div>
                  {entry.note && (
                    <p className="text-xs text-zinc-400 mt-1">{entry.note}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => deleteProgressPhotoEntry(uid, entry.id)}
                  className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center shrink-0"
                  title="Kaydı Sil"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {ANGLES.map(({ key, label }) => {
                  const url = entry[key];
                  return (
                    <div key={key} className="space-y-1">
                      <span className="text-[11px] text-zinc-400 block">{label}</span>
                      {url ? (
                        <img
                          src={url}
                          alt={`${entry.date} ${label}`}
                          onClick={() => setLightboxUrl(url)}
                          className="w-full h-36 sm:h-52 object-cover rounded-xl border border-zinc-800 cursor-pointer hover:opacity-90 transition-opacity"
                        />
                      ) : (
                        <div className="w-full h-36 sm:h-52 rounded-xl border border-dashed border-zinc-800 flex items-center justify-center text-[11px] text-zinc-600">
                          Yok
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-zinc-900 text-white flex items-center justify-center border border-zinc-700"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Büyük Önizleme"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
