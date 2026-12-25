import React, { useMemo, useState, useEffect } from 'react';
import {
  Play,
  Plus,
  Trash2,
  Check,
  Clock,
  History,
  Save,
  Sparkles,
  Copy,
  ChevronDown,
  ChevronUp,
  X,
  Coffee,
  Target,
  ArrowUp,
  ArrowDown,
  SkipForward,
  SlidersHorizontal,
  Link2,
  Unlink,
  StickyNote,
  Wrench,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import {
  EQUIPMENT_PRESETS,
  type RoutineDay,
  type WeightUnitMode,
  type WorkoutExercise,
  type WorkoutLog,
  type WorkoutSet,
} from '../types';
import { formatFullDateTr, getTodayDateString } from '../utils/date';
import { primeAudio } from '../utils/sound';
import {
  deleteWorkoutLog,
  realignWorkoutCycle,
  saveExerciseSetting,
  saveWorkoutLog,
  seedDefaultRoutinesAndMeals,
} from '../services/firestoreService';
import {
  getExerciseVariantKey,
  getNextQueueRoutine,
  getWeightModeLabel,
  getWeightModeShortLabel,
  inferEquipmentFromName,
  inferWeightMode,
  isRestWorkoutLog,
  nextSetType,
  normalizeEquipment,
  normalizeSetType,
  SET_TYPE_META,
} from '../utils/workoutHelpers';
import { EditWorkoutModal } from './EditWorkoutModal';

interface WorkoutScreenProps {
  uid: string;
  routines: RoutineDay[];
  workouts: WorkoutLog[];
  exerciseSettings: Record<string, string>;
  onStartRestTimer: () => void;
}

export const WorkoutScreen: React.FC<WorkoutScreenProps> = ({
  uid,
  routines,
  workouts,
  exerciseSettings,
  onStartRestTimer,
}) => {
  const [activeRoutineName, setActiveRoutineName] = useState<string | null>(null);
  const [activeDayOrder, setActiveDayOrder] = useState<number | undefined>(undefined);
  const [activeIsRestDay, setActiveIsRestDay] = useState<boolean>(false);
  const [workoutDate, setWorkoutDate] = useState<string>(getTodayDateString());
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [notes, setNotes] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [newExerciseName, setNewExerciseName] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Per-card UI state for variation picker & machine setting editor
  const [openVariationIdx, setOpenVariationIdx] = useState<number | null>(null);
  const [customEquipmentInput, setCustomEquipmentInput] = useState('');
  const [openSettingIdx, setOpenSettingIdx] = useState<number | null>(null);
  const [settingDraft, setSettingDraft] = useState('');
  const [editingWorkout, setEditingWorkout] = useState<WorkoutLog | null>(null);
  const [realigning, setRealigning] = useState(false);

  const draftStorageKey = `sporum_active_workout_${uid}`;

  // Restore in-progress workout draft if phone/browser closed unexpectedly
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        activeRoutineName: string;
        activeDayOrder?: number;
        activeIsRestDay?: boolean;
        workoutDate: string;
        exercises: WorkoutExercise[];
        notes: string;
        startedAt: number | null;
      };
      if (parsed.activeRoutineName) {
        setActiveRoutineName(parsed.activeRoutineName);
        setActiveDayOrder(parsed.activeDayOrder);
        setActiveIsRestDay(Boolean(parsed.activeIsRestDay));
        setWorkoutDate(parsed.workoutDate || getTodayDateString());
        setExercises(parsed.exercises || []);
        setNotes(parsed.notes || '');
        setStartedAt(parsed.startedAt || Date.now());
      }
    } catch {
      // Ignore malformed draft
    }
  }, [draftStorageKey]);

  // Auto-save in-progress workout draft on every change
  useEffect(() => {
    try {
      if (activeRoutineName === null) {
        localStorage.removeItem(draftStorageKey);
      } else {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            activeRoutineName,
            activeDayOrder,
            activeIsRestDay,
            workoutDate,
            exercises,
            notes,
            startedAt,
          })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    activeRoutineName,
    activeDayOrder,
    activeIsRestDay,
    workoutDate,
    exercises,
    notes,
    startedAt,
  ]);

  // Active 5-day queue (excludes any legacy fixed Rest Day card)
  const activeRoutines = useMemo(
    () =>
      routines.filter(
        (r) => !r.isRestDay && !r.name.trim().toLowerCase().includes('dinlenme')
      ),
    [routines]
  );

  // Determine the next routine in the queue based on the last completed active workout
  const nextRoutine = useMemo(
    () => getNextQueueRoutine(activeRoutines, workouts),
    [activeRoutines, workouts]
  );

  const handleLogRestToday = async () => {
    await saveWorkoutLog(uid, {
      date: getTodayDateString(),
      routineName: 'Dinlenme',
      isRestDay: true,
      durationMinutes: 0,
      notes: 'Dinlenme ve toparlanma günü',
      exercises: [],
      createdAt: Date.now(),
    });
    setStatusMessage('Bugün dinlenme günü olarak kaydedildi. Sıradaki antrenman sıran değişmedi.');
  };

  const handleRealignCycle = async () => {
    setRealigning(true);
    try {
      const { removedRestLogs } = await realignWorkoutCycle(uid);
      setStatusMessage(
        removedRestLogs > 0
          ? `5'li antrenman döngüsü hizalandı ve ${removedRestLogs} gereksiz dinlenme kaydı temizlendi.`
          : "5'li aktif antrenman döngüsü (Pull 1 → Push 1 → Pull 2 → Push 2 → Legs) hizalandı."
      );
    } finally {
      setRealigning(false);
    }
  };

  // Live elapsed workout duration
  useEffect(() => {
    if (!startedAt) return;
    const update = () => {
      setElapsedMinutes(Math.max(1, Math.round((Date.now() - startedAt) / 60000)));
    };
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  // Map of previous sets & notes keyed by (exerciseName + equipment)
  const previousVariantMap = useMemo(() => {
    const setsMap = new Map<string, WorkoutSet[]>();
    const noteMap = new Map<string, string>();
    const nameFallbackSetsMap = new Map<string, WorkoutSet[]>();

    for (const wo of workouts) {
      for (const ex of wo.exercises) {
        if (ex.skipped) continue;
        const variantKey = getExerciseVariantKey(ex.name, ex.equipment);
        const nameOnlyKey = ex.name.trim().toLowerCase();

        if (!noteMap.has(variantKey) && ex.note?.trim()) {
          noteMap.set(variantKey, ex.note.trim());
        }

        const workingSets = ex.sets.filter(
          (s) =>
            normalizeSetType(s.setType) !== 'warmup' &&
            (s.completed || s.weight > 0 || s.reps > 0)
        );
        const usableSets =
          workingSets.length > 0
            ? workingSets
            : ex.sets.filter((s) => s.completed || s.weight > 0 || s.reps > 0);

        if (usableSets.length > 0) {
          if (!setsMap.has(variantKey)) {
            setsMap.set(variantKey, usableSets);
          }
          if (!nameFallbackSetsMap.has(nameOnlyKey)) {
            nameFallbackSetsMap.set(nameOnlyKey, usableSets);
          }
        }
      }
    }
    return { setsMap, noteMap, nameFallbackSetsMap };
  }, [workouts]);

  const startFromRoutine = (routine: RoutineDay) => {
    const initialExercises: WorkoutExercise[] = routine.exercises.map((ex) => {
      const eq = normalizeEquipment(ex.equipment ?? inferEquipmentFromName(ex.name));
      const mode = ex.weightMode ?? inferWeightMode(eq);
      const variantKey = getExerciseVariantKey(ex.name, eq);
      const prevSets =
        previousVariantMap.setsMap.get(variantKey) ??
        previousVariantMap.nameFallbackSetsMap.get(ex.name.trim().toLowerCase());

      const sets: WorkoutSet[] = Array.from({ length: ex.targetSets }, (_, idx) => {
        const prev = prevSets?.[idx];
        return {
          setNumber: idx + 1,
          weight: prev ? prev.weight : 0,
          reps: prev ? prev.reps : 0,
          rir: prev?.rir,
          completed: false,
          setType: 'normal',
        };
      });

      return {
        muscleGroup: ex.muscleGroup,
        name: ex.name,
        equipment: eq,
        weightMode: mode,
        targetSets: ex.targetSets,
        targetReps: ex.targetReps,
        skipped: false,
        sets,
      };
    });

    setActiveRoutineName(routine.name);
    setActiveDayOrder(routine.dayOrder);
    setActiveIsRestDay(Boolean(routine.isRestDay));
    setWorkoutDate(getTodayDateString());
    setExercises(initialExercises);
    setNotes(routine.isRestDay ? routine.notes ?? '' : '');
    setStartedAt(Date.now());
    setStatusMessage(null);
    setOpenVariationIdx(null);
    setOpenSettingIdx(null);
  };

  const startEmptyWorkout = () => {
    setActiveRoutineName('Serbest Antrenman');
    setActiveDayOrder(undefined);
    setActiveIsRestDay(false);
    setWorkoutDate(getTodayDateString());
    setExercises([]);
    setNotes('');
    setStartedAt(Date.now());
    setStatusMessage(null);
    setOpenVariationIdx(null);
    setOpenSettingIdx(null);
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultRoutinesAndMeals(uid);
      setStatusMessage('6 günlük Pull / Push / Dinlenme / Legs döngüsü yüklendi.');
    } finally {
      setSeeding(false);
    }
  };

  const updateExercise = (exIdx: number, patch: Partial<WorkoutExercise>) => {
    setExercises((prev) =>
      prev.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex))
    );
  };

  const changeExerciseEquipment = (exIdx: number, nextEquipment: string) => {
    const cleaned = normalizeEquipment(nextEquipment);
    const nextMode = inferWeightMode(cleaned);
    updateExercise(exIdx, { equipment: cleaned, weightMode: nextMode });
    setOpenVariationIdx(null);
    setCustomEquipmentInput('');
  };

  const moveExercise = (exIdx: number, direction: -1 | 1) => {
    const targetIdx = exIdx + direction;
    if (targetIdx < 0 || targetIdx >= exercises.length) return;
    setExercises((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(exIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const toggleSupersetWithNext = (exIdx: number) => {
    if (exIdx >= exercises.length - 1) return;
    const current = exercises[exIdx];
    const next = exercises[exIdx + 1];

    if (
      current.supersetGroupId &&
      current.supersetGroupId === next.supersetGroupId
    ) {
      // Unlink
      setExercises((prev) =>
        prev.map((ex, i) =>
          i === exIdx || i === exIdx + 1
            ? { ...ex, supersetGroupId: undefined }
            : ex
        )
      );
    } else {
      const groupId = current.supersetGroupId || next.supersetGroupId || `ss_${Date.now()}`;
      setExercises((prev) =>
        prev.map((ex, i) =>
          i === exIdx || i === exIdx + 1 ? { ...ex, supersetGroupId: groupId } : ex
        )
      );
    }
  };

  const updateSet = (
    exIdx: number,
    setIdx: number,
    patch: Partial<WorkoutSet>
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)),
        };
      })
    );
  };

  const toggleSetCompleted = (exIdx: number, setIdx: number) => {
    primeAudio();
    const targetEx = exercises[exIdx];
    const current = targetEx?.sets[setIdx];
    const nextCompleted = !current?.completed;

    updateSet(exIdx, setIdx, { completed: nextCompleted });

    if (nextCompleted) {
      // If part of a superset, only start rest timer when all exercises in this superset have completed this setIdx
      if (targetEx?.supersetGroupId) {
        const groupId = targetEx.supersetGroupId;
        const allOthersDone = exercises.every((ex, idx) => {
          if (idx === exIdx || ex.supersetGroupId !== groupId || ex.skipped) {
            return true;
          }
          const correspondingSet = ex.sets[setIdx];
          return correspondingSet ? correspondingSet.completed : true;
        });
        if (allOthersDone) {
          onStartRestTimer();
        }
      } else {
        onStartRestTimer();
      }
    }
  };

  const addSetToExercise = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              setNumber: ex.sets.length + 1,
              weight: last ? last.weight : 0,
              reps: last ? last.reps : 0,
              completed: false,
              setType: 'normal',
            },
          ],
        };
      })
    );
  };

  const removeSetFromExercise = (exIdx: number, setIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const filtered = ex.sets
          .filter((_, j) => j !== setIdx)
          .map((s, j) => ({ ...s, setNumber: j + 1 }));
        return { ...ex, sets: filtered };
      })
    );
  };

  const addCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newExerciseName.trim();
    if (!trimmed) return;
    const eq = inferEquipmentFromName(trimmed);
    const mode = inferWeightMode(eq);
    const variantKey = getExerciseVariantKey(trimmed, eq);
    const prevSets =
      previousVariantMap.setsMap.get(variantKey) ??
      previousVariantMap.nameFallbackSetsMap.get(trimmed.toLowerCase());

    setExercises((prev) => [
      ...prev,
      {
        muscleGroup: 'Ekstra',
        name: trimmed,
        equipment: eq,
        weightMode: mode,
        targetSets: 3,
        targetReps: '8-12',
        skipped: false,
        sets: [
          {
            setNumber: 1,
            weight: prevSets?.[0]?.weight ?? 0,
            reps: prevSets?.[0]?.reps ?? 0,
            completed: false,
            setType: 'normal',
          },
        ],
      },
    ]);
    setNewExerciseName('');
  };

  const removeExercise = (exIdx: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== exIdx));
  };

  const handleSaveWorkout = async () => {
    if (!activeRoutineName) return;
    setSaving(true);
    try {
      await saveWorkoutLog(uid, {
        date: workoutDate,
        ...(activeDayOrder !== undefined ? { dayOrder: activeDayOrder } : {}),
        routineName: activeRoutineName,
        durationMinutes: Math.max(1, elapsedMinutes),
        notes: notes.trim(),
        exercises,
        createdAt: Date.now(),
      });
      setActiveRoutineName(null);
      setActiveDayOrder(undefined);
      setActiveIsRestDay(false);
      setExercises([]);
      setStartedAt(null);
      setStatusMessage('Antrenman kaydedildi! Döngü bir sonraki güne ilerledi.');
    } finally {
      setSaving(false);
    }
  };

  // --- Active Workout View ---
  if (activeRoutineName !== null) {
    const activeExercises = exercises.filter((ex) => !ex.skipped);
    const completedCount = activeExercises.reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
      0
    );
    const totalCount = activeExercises.reduce((acc, ex) => acc + ex.sets.length, 0);

    const progressPct =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return (
      <div className="space-y-4 pb-32">
        {/* Sticky Apple-HIG Frosted Active Workout Header */}
        <div className="sticky top-[52px] md:top-2 z-20 rounded-2xl border border-white/10 bg-zinc-900/85 backdrop-blur-2xl p-3.5 sm:p-4 space-y-2.5 shadow-xl">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {activeDayOrder !== undefined && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                    {activeDayOrder}. Gün
                  </span>
                )}
                <input
                  type="text"
                  value={activeRoutineName}
                  onChange={(e) => setActiveRoutineName(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-lg sm:text-xl font-bold text-white focus:outline-none border-b border-transparent focus:border-emerald-500 truncate"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-zinc-400 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  {elapsedMinutes} dk
                </span>
                {!activeIsRestDay && (
                  <span>
                    Set: <strong className="text-zinc-200">{completedCount}/{totalCount}</strong>
                  </span>
                )}
                <input
                  type="date"
                  value={workoutDate}
                  onChange={(e) => setWorkoutDate(e.target.value)}
                  className="bg-zinc-950/80 border border-zinc-800 rounded-lg px-2 py-0.5 text-xs text-zinc-300"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveRoutineName(null);
                  setStartedAt(null);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-zinc-700/80 text-zinc-300 hover:bg-zinc-800 active:scale-95 text-xs sm:text-sm font-medium transition-transform"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={saving || (!activeIsRestDay && exercises.length === 0)}
                onClick={handleSaveWorkout}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-50 text-zinc-950 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-transform"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Kaydediliyor...' : 'Bitir'}</span>
              </button>
            </div>
          </div>

          {!activeIsRestDay && totalCount > 0 && (
            <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              activeIsRestDay
                ? 'Dinlenme günü notu (örn. 30 dk yürüyüş, mobilite/esneme)...'
                : 'Antrenman notu (örn. enerji yüksek, son sette drop set)...'
            }
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800/90 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {activeIsRestDay ? (
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-6 text-center space-y-2">
            <Coffee className="w-10 h-10 text-sky-400 mx-auto" />
            <h3 className="text-lg font-semibold text-white">Dinlenme &amp; Toparlanma Günü</h3>
            <p className="text-sm text-zinc-300 max-w-md mx-auto">
              Kasların büyümesi dinlenirken gerçekleşir. İstersen yukarıya hafif kardiyo veya esneme notu ekleyip günü tamamlayabilirsin.
            </p>
          </div>
        ) : (
          <>
            {/* Exercises List */}
            <div className="space-y-4">
              {exercises.map((ex, exIdx) => {
                const eq = normalizeEquipment(ex.equipment);
                const variantKey = getExerciseVariantKey(ex.name, eq);
                const prevSets = previousVariantMap.setsMap.get(variantKey);
                const prevNote = previousVariantMap.noteMap.get(variantKey);
                const savedSetting = exerciseSettings[variantKey];
                const isSuperset = Boolean(ex.supersetGroupId);
                const isLinkedToNext =
                  isSuperset &&
                  exercises[exIdx + 1]?.supersetGroupId === ex.supersetGroupId;

                return (
                  <div key={`${ex.name}-${exIdx}`} className="space-y-2">
                    <div
                      className={`rounded-2xl border p-4 space-y-3 transition-all ${
                        ex.skipped
                          ? 'border-zinc-800/60 bg-zinc-900/30 opacity-60'
                          : isSuperset
                          ? 'border-violet-500/50 bg-violet-950/10 border-l-4 border-l-violet-500'
                          : 'border-zinc-800 bg-zinc-900/70'
                      }`}
                    >
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isSuperset && (
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-violet-500/20 text-violet-300 border border-violet-500/40">
                                Süper Set
                              </span>
                            )}
                            {ex.muscleGroup && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                {ex.muscleGroup}
                              </span>
                            )}
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              {eq}
                            </span>
                            <h3
                              className={`font-semibold text-base text-white ${
                                ex.skipped ? 'line-through text-zinc-400' : ''
                              }`}
                            >
                              {ex.name}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {(ex.targetSets || ex.targetReps) && (
                              <span className="text-emerald-400/90 font-medium inline-flex items-center gap-1">
                                <Target className="w-3.5 h-3.5" />
                                Hedef: {ex.targetSets ?? ex.sets.length} ×{' '}
                                {ex.targetReps || '8-12'}
                              </span>
                            )}

                            <select
                              value={ex.weightMode ?? 'total'}
                              onChange={(e) =>
                                updateExercise(exIdx, {
                                  weightMode: e.target.value as WeightUnitMode,
                                })
                              }
                              className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-0.5 text-[11px] text-zinc-300 focus:outline-none focus:border-emerald-500"
                              title="Ağırlık birimi standardı"
                            >
                              <option value="total">Toplam (kg)</option>
                              <option value="per_hand">Tek El (kg)</option>
                              <option value="bodyweight_plus">Vücut Ağırlığı (+kg)</option>
                            </select>
                          </div>
                        </div>

                        {/* Card Controls: Move Up/Down, Skip, Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={exIdx === 0}
                            onClick={() => moveExercise(exIdx, -1)}
                            className="min-h-[38px] min-w-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-25 flex items-center justify-center"
                            title="Yukarı taşı"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={exIdx === exercises.length - 1}
                            onClick={() => moveExercise(exIdx, 1)}
                            className="min-h-[38px] min-w-[36px] rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-25 flex items-center justify-center"
                            title="Aşağı taşı"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateExercise(exIdx, { skipped: !ex.skipped })
                            }
                            className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1 ${
                              ex.skipped
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'text-zinc-400 hover:text-amber-300 hover:bg-zinc-800'
                            }`}
                            title="Bugünlük atla"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {ex.skipped ? 'Atlandı' : 'Atla'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeExercise(exIdx)}
                            className="min-h-[38px] min-w-[36px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center"
                            title="Hareketi Kaldır"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Action Pills: Variation Switcher + Machine Setting */}
                      {!ex.skipped && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenVariationIdx(
                                openVariationIdx === exIdx ? null : exIdx
                              );
                              setCustomEquipmentInput('');
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1.5"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                            Varyasyon Değiştir (Bugünlük)
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (openSettingIdx === exIdx) {
                                setOpenSettingIdx(null);
                              } else {
                                setSettingDraft(savedSetting || '');
                                setOpenSettingIdx(exIdx);
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1.5"
                          >
                            <Wrench className="w-3.5 h-3.5 text-sky-400" />
                            {savedSetting ? `Ayar: ${savedSetting}` : 'Makine/Sehpa Ayarı'}
                          </button>
                        </div>
                      )}

                      {/* Inline Variation Picker */}
                      {openVariationIdx === exIdx && !ex.skipped && (
                        <div className="rounded-xl border border-amber-500/30 bg-zinc-950 p-3 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-amber-300">
                              Sadece Bugün İçin Ekipman / Varyasyon Seç (Ana şablon değişmez)
                            </span>
                            <button
                              type="button"
                              onClick={() => setOpenVariationIdx(null)}
                              className="text-zinc-400 hover:text-white"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {EQUIPMENT_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => changeExerciseEquipment(exIdx, preset)}
                                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                                  eq === preset
                                    ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={customEquipmentInput}
                              onChange={(e) => setCustomEquipmentInput(e.target.value)}
                              placeholder="Özel isim (örn. Plakalı Makine A)..."
                              className="flex-1 min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                customEquipmentInput.trim() &&
                                changeExerciseEquipment(exIdx, customEquipmentInput)
                              }
                              className="min-h-[40px] px-3 rounded-lg bg-amber-500 text-zinc-950 font-semibold text-xs"
                            >
                              Uygula
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Permanent Machine/Bench Setting Editor */}
                      {openSettingIdx === exIdx && !ex.skipped && (
                        <div className="rounded-xl border border-sky-500/30 bg-zinc-950 p-3 flex flex-wrap gap-2 items-center">
                          <input
                            type="text"
                            value={settingDraft}
                            onChange={(e) => setSettingDraft(e.target.value)}
                            placeholder="Örn. Sehpa açısı 3. kademe, Pim 7..."
                            className="flex-1 min-w-[180px] min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await saveExerciseSetting(uid, variantKey, settingDraft);
                              setOpenSettingIdx(null);
                            }}
                            className="min-h-[40px] px-3.5 rounded-lg bg-sky-500 text-zinc-950 font-semibold text-xs"
                          >
                            Sabit Kaydet
                          </button>
                        </div>
                      )}

                      {/* Previous Note Reminder */}
                      {!ex.skipped && prevNote && (
                        <div className="rounded-lg bg-sky-500/10 border border-sky-500/25 px-3 py-1.5 text-[11px] text-sky-200 flex items-center gap-1.5">
                          <StickyNote className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>
                            <strong>Önceki Not ({eq}):</strong> {prevNote}
                          </span>
                        </div>
                      )}

                      {!ex.skipped && (
                        <>
                          {/* Column labels (Apple HIG aligned 5-slot layout) */}
                          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-500 px-1.5">
                            <div className="w-11 shrink-0 text-center">Set</div>
                            <div className="flex-1 min-w-0 text-center">
                              {getWeightModeShortLabel(ex.weightMode)} (kg)
                            </div>
                            <div className="flex-1 min-w-0 text-center">Tekrar</div>
                            <div className="w-12 shrink-0 text-center">RIR</div>
                            <div className="w-12 shrink-0 text-center">✓</div>
                          </div>

                          <div className="space-y-3">
                            {ex.sets.map((set, setIdx) => {
                              const prevSet =
                                prevSets?.[setIdx] ?? prevSets?.[prevSets.length - 1];
                              const sType = normalizeSetType(set.setType);
                              const typeMeta = SET_TYPE_META[sType];

                              return (
                                <div key={setIdx} className="space-y-1.5">
                                  {(prevSet || ex.sets.length > 1) && (
                                    <div className="flex items-center justify-between px-1">
                                      {prevSet ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateSet(exIdx, setIdx, {
                                              weight: prevSet.weight,
                                              reps: prevSet.reps,
                                            })
                                          }
                                          className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-emerald-400 active:scale-95 bg-zinc-800/70 hover:bg-emerald-500/10 border border-white/[0.06] rounded-full px-2.5 py-1 transition-all tabular-nums"
                                          title="Önceki değeri kopyala"
                                        >
                                          <Copy className="w-3 h-3" />
                                          Önceki ({eq}): {prevSet.weight}kg × {prevSet.reps}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-zinc-600">
                                          {eq} için önceki kayıt yok
                                        </span>
                                      )}
                                      {ex.sets.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            removeSetFromExercise(exIdx, setIdx)
                                          }
                                          className="text-[11px] text-zinc-500 hover:text-rose-400 px-2 py-0.5"
                                        >
                                          Seti sil
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  <div
                                    className={`flex items-center gap-2 rounded-2xl p-1.5 transition-colors ${
                                      set.completed
                                        ? 'bg-emerald-500/10 border border-emerald-500/35'
                                        : sType === 'warmup'
                                        ? 'bg-sky-950/25 border border-sky-500/25'
                                        : 'bg-zinc-950/70 border border-white/[0.07]'
                                    }`}
                                  >
                                    {/* Set Number + Clickable Set Type Badge (N / I / D / F) */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSet(exIdx, setIdx, {
                                          setType: nextSetType(sType),
                                        })
                                      }
                                      title={`${typeMeta.label} — değiştirmek için dokun`}
                                      className={`w-11 min-h-[48px] shrink-0 rounded-xl border text-xs font-bold flex items-center justify-center gap-0.5 active:scale-95 transition-all tabular-nums ${typeMeta.badgeClass}`}
                                    >
                                      <span>{set.setNumber}</span>
                                      <span className="text-[10px] opacity-90">
                                        {typeMeta.code}
                                      </span>
                                    </button>

                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      step="0.5"
                                      min="0"
                                      value={set.weight || ''}
                                      placeholder="0"
                                      onChange={(e) =>
                                        updateSet(exIdx, setIdx, {
                                          weight: parseFloat(e.target.value) || 0,
                                        })
                                      }
                                      className="flex-1 min-w-0 min-h-[48px] px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-center text-base font-bold text-white tabular-nums focus:outline-none focus:border-emerald-500"
                                    />

                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      min="0"
                                      value={set.reps || ''}
                                      placeholder="0"
                                      onChange={(e) =>
                                        updateSet(exIdx, setIdx, {
                                          reps: parseInt(e.target.value, 10) || 0,
                                        })
                                      }
                                      className="flex-1 min-w-0 min-h-[48px] px-2 rounded-xl bg-zinc-900 border border-zinc-800 text-center text-base font-bold text-white tabular-nums focus:outline-none focus:border-emerald-500"
                                    />

                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      min="0"
                                      max="10"
                                      value={set.rir ?? ''}
                                      placeholder="-"
                                      onChange={(e) =>
                                        updateSet(exIdx, setIdx, {
                                          rir:
                                            e.target.value === ''
                                              ? undefined
                                              : parseInt(e.target.value, 10),
                                        })
                                      }
                                      className="w-12 shrink-0 min-h-[48px] px-1 rounded-xl bg-zinc-900 border border-zinc-800 text-center text-base text-zinc-300 tabular-nums focus:outline-none focus:border-emerald-500"
                                    />

                                    <button
                                      type="button"
                                      onClick={() => toggleSetCompleted(exIdx, setIdx)}
                                      className={`w-12 min-h-[48px] shrink-0 rounded-xl flex items-center justify-center font-semibold active:scale-95 transition-all ${
                                        set.completed
                                          ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                                          : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                                      }`}
                                      aria-label="Seti tamamla"
                                    >
                                      <Check className="w-5 h-5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => addSetToExercise(exIdx)}
                              className="flex-1 min-h-[44px] rounded-xl border border-dashed border-zinc-700 hover:border-emerald-500/50 text-zinc-400 hover:text-emerald-400 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                              Set Ekle
                            </button>
                          </div>

                          {/* Per-exercise single-line quick note */}
                          <input
                            type="text"
                            value={ex.note ?? ''}
                            onChange={(e) =>
                              updateExercise(exIdx, { note: e.target.value })
                            }
                            placeholder="Hareket notu (örn. Sağ kol 1 tekrar eksik, sehpa açısı 3)..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-zinc-950/70 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-sky-500"
                          />
                        </>
                      )}
                    </div>

                    {/* Superset Link Toggle between this and next exercise */}
                    {exIdx < exercises.length - 1 && (
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => toggleSupersetWithNext(exIdx)}
                          className={`min-h-[32px] px-3 rounded-full text-[11px] font-medium border flex items-center gap-1.5 transition-colors ${
                            isLinkedToNext
                              ? 'bg-violet-500/20 border-violet-500/40 text-violet-300'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-violet-300 hover:border-violet-500/30'
                          }`}
                        >
                          {isLinkedToNext ? (
                            <>
                              <Unlink className="w-3 h-3" />
                              Süper Set Bağlı (Kaldır)
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3 h-3" />
                              Sonrakiyle Süper Set Bağla
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Set Type Legend */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3.5 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-400">
              <span className="font-semibold text-zinc-300">Set Tipleri (dokunarak değiştir):</span>
              <span><strong>N</strong> Normal</span>
              <span className="text-sky-300"><strong>I</strong> Isınma (grafiğe girmez)</span>
              <span className="text-amber-300"><strong>D</strong> Drop Set</span>
              <span className="text-rose-300"><strong>F</strong> Tükeniş</span>
            </div>

            {/* Add Custom Exercise */}
            <form
              onSubmit={addCustomExercise}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3 flex gap-2"
            >
              <input
                type="text"
                value={newExerciseName}
                onChange={(e) => setNewExerciseName(e.target.value)}
                placeholder="Ekstra hareket ekle (örn. Cable Fly)..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                Ekle
              </button>
            </form>
          </>
        )}
      </div>
    );
  }

  // --- 5-Day Active Queue Selection & History View ---
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Antrenman Kuyruğu</h2>
          <p className="text-sm text-zinc-400">
            5 aktif antrenman günü sırayla ilerler; araya dinlenme girse de sıran kaymaz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLogRestToday}
            className="min-h-[44px] px-3.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-xs sm:text-sm font-medium text-sky-300 flex items-center gap-1.5"
          >
            <Coffee className="w-4 h-4" />
            Bugün Dinlendim
          </button>
          <button
            type="button"
            onClick={startEmptyWorkout}
            className="min-h-[44px] px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs sm:text-sm font-medium text-white flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            Serbest Antrenman
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeRoutines.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center space-y-4">
          <Sparkles className="w-10 h-10 text-emerald-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-white">Henüz Program Yüklenmemiş</h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              5 günlük Pull 1 / Push 1 / Pull 2 / Push 2 / Legs kuyruğunu ve sabit öğünlerini tek tıkla yükleyebilirsin.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDefaults}
            className="min-h-[48px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {seeding ? 'Yükleniyor...' : '5 Günlük Programı Yükle'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {activeRoutines.map((routine, idx) => {
            const isNext = nextRoutine?.id === routine.id;
            return (
              <div
                key={routine.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                  isNext
                    ? 'border-emerald-500/70 bg-emerald-950/20 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/30'
                    : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-400">
                      {idx + 1}. Antrenman
                    </span>
                    {isNext && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500 text-zinc-950">
                        Sıradaki Gün
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-lg text-white leading-snug">
                    {routine.name}
                  </h3>

                  <ul className="space-y-1.5 text-xs text-zinc-400">
                    {routine.exercises.map((ex, eIdx) => (
                      <li
                        key={eIdx}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          <span className="text-sky-400/90 font-medium">
                            {ex.muscleGroup}
                          </span>{' '}
                          • {ex.name}
                        </span>
                        <span className="text-zinc-500 shrink-0">
                          {ex.targetSets}×{ex.targetReps}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => startFromRoutine(routine)}
                  className={`w-full min-h-[44px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                    isNext
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-white'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  Antrenmanı Başlat
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Workouts */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowHistory((s) => !s)}
          className="w-full min-h-[52px] px-4 flex items-center justify-between text-left hover:bg-zinc-800/40 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-sky-400" />
            <span className="font-semibold text-white">
              Tamamlanan Antrenmanlar ({workouts.length})
            </span>
          </div>
          {showHistory ? (
            <ChevronUp className="w-5 h-5 text-zinc-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-zinc-400" />
          )}
        </button>

        {showHistory && (
          <div className="border-t border-zinc-800">
            <div className="px-4 py-2.5 bg-zinc-950/60 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                Eski 6'lı döngüden kalan dinlenme şablonu veya bugünkü gereksiz dinlenme kaydı varsa tek tıkla hizalayın.
              </span>
              <button
                type="button"
                disabled={realigning}
                onClick={handleRealignCycle}
                className="min-h-[36px] px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-emerald-300 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${realigning ? 'animate-spin' : ''}`} />
                {realigning ? 'Hizalanıyor...' : "Döngüyü 5'li Sisteme Hizala"}
              </button>
            </div>

            <div className="divide-y divide-zinc-800/80">
            {workouts.length === 0 ? (
              <p className="p-4 text-sm text-zinc-500">Henüz kayıtlı antrenman yok.</p>
            ) : (
              workouts.slice(0, 20).map((wo) => {
                const isRest = isRestWorkoutLog(wo);
                const totalVol = wo.exercises
                  .filter((ex) => !ex.skipped)
                  .reduce(
                    (acc, ex) =>
                      acc +
                      ex.sets
                        .filter(
                          (s) =>
                            s.completed && normalizeSetType(s.setType) !== 'warmup'
                        )
                        .reduce((sAcc, s) => sAcc + s.weight * s.reps, 0),
                    0
                  );
                return (
                  <div
                    key={wo.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-zinc-900/80"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {isRest ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            Dinlenme
                          </span>
                        ) : wo.dayOrder ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                            {wo.dayOrder}. Gün
                          </span>
                        ) : null}
                        <span className="font-semibold text-white">{wo.routineName}</span>
                        <span className="text-xs text-zinc-400">
                          {formatFullDateTr(wo.date)}
                        </span>
                      </div>
                      {!isRest && (
                        <>
                          <p className="text-xs text-zinc-400">
                            {wo.exercises.filter((e) => !e.skipped).length} hareket •{' '}
                            {wo.durationMinutes} dk
                            {totalVol > 0 && (
                              <>
                                {' • Çalışma Hacmi: '}
                                <span className="text-emerald-400 font-medium">
                                  {totalVol.toLocaleString('tr-TR')} kg
                                </span>
                              </>
                            )}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {wo.exercises.slice(0, 4).map((ex, i) => (
                              <span
                                key={i}
                                className="text-[10px] px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400"
                              >
                                {ex.name} ({normalizeEquipment(ex.equipment)} •{' '}
                                {getWeightModeLabel(ex.weightMode)})
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                      {wo.notes && <p className="text-xs text-zinc-500 italic">"{wo.notes}"</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingWorkout(wo)}
                        className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-400 hover:text-sky-400 hover:bg-zinc-800 flex items-center justify-center"
                        title="Antrenmanı Düzenle"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWorkoutLog(uid, wo.id)}
                        className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center"
                        title="Antrenmanı Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            </div>
          </div>
        )}
      </div>

      {editingWorkout && (
        <EditWorkoutModal
          uid={uid}
          workout={editingWorkout}
          onClose={() => setEditingWorkout(null)}
          onSaved={() =>
            setStatusMessage('Antrenman kaydı güncellendi; grafikler ve referanslar yenilendi.')
          }
        />
      )}
    </div>
  );
};
