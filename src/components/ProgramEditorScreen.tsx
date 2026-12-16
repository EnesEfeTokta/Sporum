import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Save,
  Check,
  Coffee,
  Sparkles,
} from 'lucide-react';
import type { RoutineDay, RoutineExercise } from '../types';
import {
  saveRoutineDay,
  seedDefaultRoutinesAndMeals,
} from '../services/firestoreService';

interface ProgramEditorScreenProps {
  uid: string;
  routines: RoutineDay[];
}

const MUSCLE_GROUPS = [
  'Sırt',
  'Göğüs',
  'Omuz',
  'Biceps',
  'Triceps',
  'Bacak',
  'Karın',
  'Kardiyo',
];

export const ProgramEditorScreen: React.FC<ProgramEditorScreenProps> = ({
  uid,
  routines,
}) => {
  const [selectedDayId, setSelectedDayId] = useState<string>('');
  const [draft, setDraft] = useState<RoutineDay | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const autoSaveTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef<boolean>(false);
  const latestDraftRef = useRef<RoutineDay | null>(null);
  latestDraftRef.current = draft;

  // New exercise form
  const [newMuscle, setNewMuscle] = useState('Sırt');
  const [newName, setNewName] = useState('');
  const [newSets, setNewSets] = useState('3');
  const [newReps, setNewReps] = useState('8-10');

  useEffect(() => {
    if (routines.length === 0) {
      setSelectedDayId('');
      setDraft(null);
      return;
    }
    if (dirtyRef.current) return;
    const exists = routines.find((r) => r.id === selectedDayId);
    const target = exists ?? routines[0];
    setSelectedDayId(target.id);
    setDraft({
      ...target,
      exercises: target.exercises.map((ex) => ({ ...ex })),
    });
  }, [routines, selectedDayId]);

  const persistRoutine = async (nextRoutine: RoutineDay) => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    dirtyRef.current = false;
    setSaving(true);
    try {
      await saveRoutineDay(uid, nextRoutine);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const scheduleAutoSave = (nextRoutine: RoutineDay) => {
    dirtyRef.current = true;
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      persistRoutine(nextRoutine);
    }, 450);
  };

  // Flush pending edits if phone/tab goes to background or closes
  useEffect(() => {
    const flush = () => {
      if (dirtyRef.current && latestDraftRef.current) {
        persistRoutine(latestDraftRef.current);
      }
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    return () => {
      window.removeEventListener('pagehide', flush);
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [uid]);

  const handleSelectDay = (day: RoutineDay) => {
    if (dirtyRef.current && latestDraftRef.current) {
      persistRoutine(latestDraftRef.current);
    }
    dirtyRef.current = false;
    setSelectedDayId(day.id);
    setDraft({
      ...day,
      exercises: day.exercises.map((ex) => ({ ...ex })),
    });
  };

  const updateExerciseField = (
    idx: number,
    patch: Partial<RoutineExercise>
  ) => {
    if (!draft) return;
    const nextRoutine: RoutineDay = {
      ...draft,
      exercises: draft.exercises.map((ex, i) =>
        i === idx ? { ...ex, ...patch } : ex
      ),
    };
    setDraft(nextRoutine);
    scheduleAutoSave(nextRoutine);
  };

  const moveExercise = async (idx: number, direction: -1 | 1) => {
    if (!draft) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= draft.exercises.length) return;
    const nextExercises = [...draft.exercises];
    const [moved] = nextExercises.splice(idx, 1);
    nextExercises.splice(targetIdx, 0, moved);
    const nextRoutine = { ...draft, exercises: nextExercises };
    setDraft(nextRoutine);
    await persistRoutine(nextRoutine);
  };

  const deleteExercise = async (idx: number) => {
    if (!draft) return;
    const nextRoutine = {
      ...draft,
      exercises: draft.exercises.filter((_, i) => i !== idx),
    };
    setDraft(nextRoutine);
    await persistRoutine(nextRoutine);
  };

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !newName.trim()) return;
    const added: RoutineExercise = {
      muscleGroup: newMuscle,
      name: newName.trim(),
      targetSets: Math.max(1, parseInt(newSets, 10) || 3),
      targetReps: newReps.trim() || '8-12',
    };
    const nextRoutine = {
      ...draft,
      isRestDay: false,
      exercises: [...draft.exercises, added],
    };
    setDraft(nextRoutine);
    setNewName('');
    await persistRoutine(nextRoutine);
  };

  if (routines.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center space-y-4">
        <Sparkles className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-lg font-semibold text-white">Program Bulunamadı</h2>
        <p className="text-sm text-zinc-400">
          6 günlük Pull / Push / Dinlenme / Legs programını yükleyerek düzenlemeye başlayabilirsin.
        </p>
        <button
          type="button"
          onClick={() => seedDefaultRoutinesAndMeals(uid)}
          className="min-h-[48px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Varsayılan Programı Yükle
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Programım</h2>
          <p className="text-sm text-zinc-400">
            6 günlük döngüdeki hareketleri, set ve tekrar hedeflerini düzenle.
          </p>
        </div>
        {savedToast && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-full px-3 py-1.5">
            <Check className="w-3.5 h-3.5" />
            Firestore'a kaydedildi
          </span>
        )}
      </div>

      {/* Day selector pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {routines.map((day) => {
          const active = day.id === draft?.id;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => handleSelectDay(day)}
              className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-all ${
                active
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-semibold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {day.dayOrder}. Gün — {day.name}
            </button>
          );
        })}
      </div>

      {draft && (
        <div className="space-y-4">
          {/* Day Header Editor */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="text-[11px] text-zinc-400 block mb-1">
                  {draft.dayOrder}. Gün Başlığı
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => {
                    const next = { ...draft, name: e.target.value };
                    setDraft(next);
                    scheduleAutoSave(next);
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-4 sm:pt-5">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-xl px-3 min-h-[44px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.isRestDay)}
                    onChange={(e) => {
                      const next = { ...draft, isRestDay: e.target.checked };
                      setDraft(next);
                      persistRoutine(next);
                    }}
                    className="accent-emerald-500 w-4 h-4"
                  />
                  Dinlenme Günü
                </label>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistRoutine(draft)}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </div>

            {draft.isRestDay && (
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">
                  Dinlenme / Toparlanma Notu
                </label>
                <input
                  type="text"
                  value={draft.notes ?? ''}
                  onChange={(e) => {
                    const next = { ...draft, notes: e.target.value };
                    setDraft(next);
                    scheduleAutoSave(next);
                  }}
                  placeholder="Örn. 30 dk yürüyüş veya esneme..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-200"
                />
              </div>
            )}
          </div>

          {draft.isRestDay ? (
            <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-6 text-center space-y-2">
              <Coffee className="w-8 h-8 text-sky-400 mx-auto" />
              <p className="text-sm text-zinc-300">
                Bu gün Dinlenme Günü olarak işaretli. İstersen aşağıdan hareket ekleyerek antrenman gününe çevirebilirsin.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {draft.exercises.map((ex, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-500">
                      #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveExercise(idx, -1)}
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-zinc-800/80 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 flex items-center justify-center"
                        title="Yukarı Taşı"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.exercises.length - 1}
                        onClick={() => moveExercise(idx, 1)}
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-zinc-800/80 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 flex items-center justify-center"
                        title="Aşağı Taşı"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteExercise(idx)}
                        className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center"
                        title="Hareketi Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-3">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Kas Grubu
                      </label>
                      <select
                        value={ex.muscleGroup}
                        onChange={(e) =>
                          updateExerciseField(idx, { muscleGroup: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                      >
                        {MUSCLE_GROUPS.map((mg) => (
                          <option key={mg} value={mg}>
                            {mg}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-5">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Hareket Adı
                      </label>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) =>
                          updateExerciseField(idx, { name: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Hedef Set
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="15"
                        value={ex.targetSets}
                        onChange={(e) =>
                          updateExerciseField(idx, {
                            targetSets: parseInt(e.target.value, 10) || 1,
                          })
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-center text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Tekrar Aralığı
                      </label>
                      <input
                        type="text"
                        value={ex.targetReps}
                        onChange={(e) =>
                          updateExerciseField(idx, { targetReps: e.target.value })
                        }
                        placeholder="8-10"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-center text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add New Exercise to Day */}
          <form
            onSubmit={handleAddExercise}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white">Bu Güne Yeni Hareket Ekle</h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value)}
                className="sm:col-span-3 min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
              >
                {MUSCLE_GROUPS.map((mg) => (
                  <option key={mg} value={mg}>
                    {mg}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Hareket adı..."
                className="sm:col-span-4 min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
              />
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="15"
                value={newSets}
                onChange={(e) => setNewSets(e.target.value)}
                placeholder="Set"
                className="sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-center text-white"
              />
              <input
                type="text"
                value={newReps}
                onChange={(e) => setNewReps(e.target.value)}
                placeholder="8-10"
                className="sm:col-span-1 min-h-[44px] px-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-center text-white"
              />
              <button
                type="submit"
                className="sm:col-span-2 min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Ekle
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
