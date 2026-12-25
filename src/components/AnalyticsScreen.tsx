import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ComposedChart,
  Bar,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Scale,
  Dumbbell,
  Camera,
  LineChart as LineChartIcon,
  LayoutDashboard,
} from 'lucide-react';
import type {
  NutritionLog,
  ProgressPhotoEntry,
  UserPreferences,
  WorkoutLog,
} from '../types';
import { formatShortDateTr } from '../utils/date';
import {
  formatExerciseVariantLabel,
  getExerciseVariantKey,
  getWeightModeLabel,
  normalizeSetType,
} from '../utils/workoutHelpers';
import { ProgressPhotosSection } from './ProgressPhotosSection';
import { OverviewHub } from './OverviewHub';

interface AnalyticsScreenProps {
  uid: string;
  workouts: WorkoutLog[];
  nutritionLogs: Record<string, NutritionLog>;
  progressPhotos: ProgressPhotoEntry[];
  preferences: UserPreferences;
  initialSubView?: 'overview' | 'charts' | 'photos';
}

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  uid,
  workouts,
  nutritionLogs,
  progressPhotos,
  preferences,
  initialSubView = 'overview',
}) => {
  const [subView, setSubView] = useState<'overview' | 'charts' | 'photos'>(initialSubView);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);
  // Unique (exercise + equipment) variants across all workouts
  const exerciseVariants = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; weightModeLabel: string }
    >();
    workouts.forEach((wo) => {
      wo.exercises.forEach((ex) => {
        if (!ex.name.trim() || ex.skipped) return;
        const key = getExerciseVariantKey(ex.name, ex.equipment);
        if (!map.has(key)) {
          map.set(key, {
            key,
            label: formatExerciseVariantLabel(ex.name, ex.equipment),
            weightModeLabel: getWeightModeLabel(ex.weightMode),
          });
        }
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label, 'tr')
    );
  }, [workouts]);

  const [selectedVariantKey, setSelectedVariantKey] = useState<string>('');
  const [excludeWarmups, setExcludeWarmups] = useState<boolean>(true);

  useEffect(() => {
    if (!selectedVariantKey && exerciseVariants.length > 0) {
      setSelectedVariantKey(exerciseVariants[0].key);
    }
  }, [exerciseVariants, selectedVariantKey]);

  const selectedVariantMeta = useMemo(
    () => exerciseVariants.find((v) => v.key === selectedVariantKey),
    [exerciseVariants, selectedVariantKey]
  );

  // Exercise progression data (chronological)
  const exerciseSeries = useMemo(() => {
    if (!selectedVariantKey) return [];
    const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));

    const points: {
      date: string;
      label: string;
      maxWeight: number;
      estimated1RM: number;
      totalVolume: number;
    }[] = [];

    for (const wo of sorted) {
      const matching = wo.exercises.filter(
        (ex) =>
          !ex.skipped &&
          getExerciseVariantKey(ex.name, ex.equipment) === selectedVariantKey
      );
      if (matching.length === 0) continue;

      let maxWeight = 0;
      let best1RM = 0;
      let totalVolume = 0;

      for (const ex of matching) {
        for (const s of ex.sets) {
          if (!s.completed && s.weight === 0) continue;
          if (excludeWarmups && normalizeSetType(s.setType) === 'warmup') continue;

          if (s.weight > maxWeight) maxWeight = s.weight;
          const est1rm =
            s.reps > 0
              ? Math.round(s.weight * (1 + s.reps / 30) * 10) / 10
              : s.weight;
          if (est1rm > best1RM) best1RM = est1rm;
          totalVolume += s.weight * s.reps;
        }
      }

      if (maxWeight > 0 || totalVolume > 0) {
        points.push({
          date: wo.date,
          label: formatShortDateTr(wo.date),
          maxWeight,
          estimated1RM: best1RM,
          totalVolume: Math.round(totalVolume),
        });
      }
    }

    return points;
  }, [workouts, selectedVariantKey, excludeWarmups]);

  // Weight & Calorie correlation data
  const weightCalorieSeries = useMemo(() => {
    return Object.values(nutritionLogs)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((log) => {
        const calories = (log.meals ?? []).reduce((sum, m) => sum + m.calories, 0);
        return {
          date: log.date,
          label: formatShortDateTr(log.date),
          calories: calories > 0 ? calories : null,
          bodyWeight: log.bodyWeight ?? null,
        };
      })
      .filter((p) => p.calories !== null || p.bodyWeight !== null);
  }, [nutritionLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Analiz &amp; Form Takibi</h2>
          <p className="text-sm text-zinc-400">
            Güç artışını, kalori-kilo korelasyonunu ve haftalık form fotoğraflarını izle.
          </p>
        </div>

        <div className="flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
          <button
            type="button"
            onClick={() => setSubView('overview')}
            className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors ${
              subView === 'overview'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Genel Bakış
          </button>
          <button
            type="button"
            onClick={() => setSubView('charts')}
            className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors ${
              subView === 'charts'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <LineChartIcon className="w-4 h-4" />
            Grafikler
          </button>
          <button
            type="button"
            onClick={() => setSubView('photos')}
            className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors ${
              subView === 'photos'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Camera className="w-4 h-4" />
            Form Fotoğrafları
          </button>
        </div>
      </div>

      {subView === 'overview' ? (
        <OverviewHub
          workouts={workouts}
          nutritionLogs={nutritionLogs}
          preferences={preferences}
        />
      ) : subView === 'photos' ? (
        <ProgressPhotosSection uid={uid} entries={progressPhotos} />
      ) : (
        <>

      {/* Exercise Progress Section */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-5 h-5 text-emerald-400" />
              <h3 className="font-semibold text-base text-white">Hareket Gelişimi</h3>
              {selectedVariantMeta && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">
                  {selectedVariantMeta.weightModeLabel}
                </span>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeWarmups}
                onChange={(e) => setExcludeWarmups(e.target.checked)}
                className="accent-emerald-500 w-3.5 h-3.5"
              />
              Isınma setlerini (I) grafikten hariç tut
            </label>
          </div>

          <select
            value={selectedVariantKey}
            onChange={(e) => setSelectedVariantKey(e.target.value)}
            disabled={exerciseVariants.length === 0}
            className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500 min-w-[240px]"
          >
            {exerciseVariants.length === 0 ? (
              <option value="">Henüz antrenman kaydı yok</option>
            ) : (
              exerciseVariants.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label}
                </option>
              ))
            )}
          </select>
        </div>

        {exerciseSeries.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Seçili hareket için henüz yeterli antrenman verisi bulunmuyor.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Max Weight & Estimated 1RM */}
            <div className="rounded-xl bg-zinc-950/60 border border-zinc-800/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-zinc-300">
                  Maksimum Ağırlık &amp; Tahmini 1RM (kg)
                </p>
                <span className="text-[11px] text-zinc-500">Epley Formülü</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={exerciseSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="label" stroke="#71717a" fontSize={11} />
                    <YAxis stroke="#71717a" fontSize={11} width={40} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        borderColor: '#27272a',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="maxWeight"
                      name="Maks. Ağırlık (kg)"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="estimated1RM"
                      name="Tahmini 1RM (kg)"
                      stroke="#38bdf8"
                      strokeWidth={2.5}
                      strokeDasharray="4 4"
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Total Volume */}
            <div className="rounded-xl bg-zinc-950/60 border border-zinc-800/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                  Toplam Antrenman Hacmi (kg)
                </p>
                <span className="text-[11px] text-zinc-500">Set × Tekrar × Ağırlık</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={exerciseSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="label" stroke="#71717a" fontSize={11} />
                    <YAxis stroke="#71717a" fontSize={11} width={48} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        borderColor: '#27272a',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="totalVolume"
                      name="Toplam Hacim (kg)"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Weight & Calorie Correlation Chart */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-sky-400" />
            <h3 className="font-semibold text-base text-white">
              Kilo &amp; Kalori Korelasyon Grafiği
            </h3>
          </div>
          <span className="text-xs text-zinc-500">Çift Eksenli Trend</span>
        </div>

        {weightCalorieSeries.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Henüz beslenme veya sabah kilosu kaydı bulunmuyor.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weightCalorieSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="label" stroke="#71717a" fontSize={11} />
                <YAxis
                  yAxisId="left"
                  stroke="#10b981"
                  fontSize={11}
                  width={48}
                  domain={[0, 'auto']}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#38bdf8"
                  fontSize={11}
                  width={42}
                  domain={['dataMin - 2', 'dataMax + 2']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#27272a',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="calories"
                  name="Kalori (kcal)"
                  fill="#10b981"
                  fillOpacity={0.35}
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="bodyWeight"
                  name="Vücut Ağırlığı (kg)"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  connectNulls
                  dot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
