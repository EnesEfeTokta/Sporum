import React, { useState } from 'react';
import { X, Save, Plus, Trash2, Check } from 'lucide-react';
import {
  EQUIPMENT_PRESETS,
  type WeightUnitMode,
  type WorkoutExercise,
  type WorkoutLog,
  type WorkoutSet,
} from '../types';
import { saveWorkoutLog } from '../services/firestoreService';
import {
  nextSetType,
  normalizeEquipment,
  normalizeSetType,
  SET_TYPE_META,
} from '../utils/workoutHelpers';

interface EditWorkoutModalProps {
  uid: string;
  workout: WorkoutLog;
  onClose: () => void;
  onSaved: () => void;
}

export const EditWorkoutModal: React.FC<EditWorkoutModalProps> = ({
  uid,
  workout,
  onClose,
  onSaved,
}) => {
  const [date, setDate] = useState(workout.date);
  const [routineName, setRoutineName] = useState(workout.routineName);
  const [durationMinutes, setDurationMinutes] = useState(
    String(workout.durationMinutes ?? 0)
  );
  const [notes, setNotes] = useState(workout.notes ?? '');
  const [exercises, setExercises] = useState<WorkoutExercise[]>(() =>
    (workout.exercises ?? []).map((ex) => ({
      ...ex,
      equipment: normalizeEquipment(ex.equipment),
      weightMode: ex.weightMode ?? 'total',
      sets: (ex.sets ?? []).map((s, idx) => ({
        ...s,
        setNumber: s.setNumber ?? idx + 1,
        setType: normalizeSetType(s.setType),
      })),
    }))
  );
  const [saving, setSaving] = useState(false);

  const updateExercise = (exIdx: number, patch: Partial<WorkoutExercise>) => {
    setExercises((prev) =>
      prev.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex))
    );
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

  const addSet = (exIdx: number) => {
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
              completed: true,
              setType: 'normal',
            },
          ],
        };
      })
    );
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets
            .filter((_, j) => j !== setIdx)
            .map((s, j) => ({ ...s, setNumber: j + 1 })),
        };
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveWorkoutLog(uid, {
        ...workout,
        id: workout.id,
        date,
        routineName: routineName.trim() || workout.routineName,
        durationMinutes: Math.max(0, parseInt(durationMinutes, 10) || 0),
        notes: notes.trim(),
        exercises,
      });
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-white">Antrenmanı Düzenle</h3>
            <p className="text-xs text-zinc-400">
              Tarih, ekipman, set ve tekrar değişiklikleri grafiklere anında yansır.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Tarih</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Program Adı</label>
              <input
                type="text"
                required
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Süre (dk)</label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 block mb-1">Genel Not</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Antrenman notu..."
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white"
            />
          </div>

          {/* Exercises */}
          <div className="space-y-3">
            {exercises.map((ex, exIdx) => {
              const eq = normalizeEquipment(ex.equipment);
              const isCustomEq = !EQUIPMENT_PRESETS.includes(
                eq as (typeof EQUIPMENT_PRESETS)[number]
              );

              return (
                <div
                  key={exIdx}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Hareket Adı
                      </label>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) =>
                          updateExercise(exIdx, { name: e.target.value })
                        }
                        className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-white"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Ekipman / Varyasyon
                      </label>
                      <select
                        value={isCustomEq ? '__custom__' : eq}
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            updateExercise(exIdx, { equipment: e.target.value });
                          }
                        }}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-amber-300"
                      >
                        {EQUIPMENT_PRESETS.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                        {isCustomEq && <option value="__custom__">{eq}</option>}
                      </select>
                      <input
                        type="text"
                        value={eq}
                        onChange={(e) =>
                          updateExercise(exIdx, { equipment: e.target.value })
                        }
                        placeholder="Veya özel ekipman..."
                        className="w-full mt-1.5 min-h-[34px] px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Ağırlık Birimi
                      </label>
                      <select
                        value={ex.weightMode ?? 'total'}
                        onChange={(e) =>
                          updateExercise(exIdx, {
                            weightMode: e.target.value as WeightUnitMode,
                          })
                        }
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
                      >
                        <option value="total">Toplam (kg)</option>
                        <option value="per_hand">Tek El (kg)</option>
                        <option value="bodyweight_plus">Vücut Ağırlığı (+kg)</option>
                      </select>
                    </div>
                  </div>

                  {/* Sets */}
                  <div className="space-y-2">
                    {ex.sets.map((s, sIdx) => {
                      const sType = normalizeSetType(s.setType);
                      const meta = SET_TYPE_META[sType];
                      return (
                        <div
                          key={sIdx}
                          className="grid grid-cols-12 gap-1.5 items-center"
                        >
                          <div className="col-span-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateSet(exIdx, sIdx, {
                                  setType: nextSetType(sType),
                                })
                              }
                              className={`min-h-[40px] w-full rounded-lg border text-xs font-bold flex items-center justify-center gap-1 ${meta.badgeClass}`}
                              title={meta.label}
                            >
                              <span>{s.setNumber}</span>
                              <span className="text-[10px]">{meta.code}</span>
                            </button>
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              value={s.weight || ''}
                              onChange={(e) =>
                                updateSet(exIdx, sIdx, {
                                  weight: parseFloat(e.target.value) || 0,
                                })
                              }
                              placeholder="kg"
                              className="w-full min-h-[40px] px-2 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-xs font-semibold text-white"
                            />
                          </div>
                          <div className="col-span-3">
                            <input
                              type="number"
                              inputMode="numeric"
                              value={s.reps || ''}
                              onChange={(e) =>
                                updateSet(exIdx, sIdx, {
                                  reps: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              placeholder="tekrar"
                              className="w-full min-h-[40px] px-2 rounded-lg bg-zinc-950 border border-zinc-800 text-center text-xs font-semibold text-white"
                            />
                          </div>
                          <div className="col-span-2 flex justify-center">
                            <button
                              type="button"
                              onClick={() =>
                                updateSet(exIdx, sIdx, {
                                  completed: !s.completed,
                                })
                              }
                              className={`min-h-[40px] w-full rounded-lg flex items-center justify-center ${
                                s.completed
                                  ? 'bg-emerald-500 text-zinc-950'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeSet(exIdx, sIdx)}
                              className="min-h-[40px] min-w-[36px] rounded-lg text-zinc-500 hover:text-rose-400 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addSet(exIdx)}
                      className="min-h-[36px] px-3 rounded-lg border border-dashed border-zinc-700 text-xs text-zinc-400 hover:text-emerald-400 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Set Ekle
                    </button>
                    <input
                      type="text"
                      value={ex.note ?? ''}
                      onChange={(e) =>
                        updateExercise(exIdx, { note: e.target.value })
                      }
                      placeholder="Hareket notu..."
                      className="flex-1 min-w-[160px] min-h-[36px] px-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900/80 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-700 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
        </div>
      </form>
    </div>
  );
};
