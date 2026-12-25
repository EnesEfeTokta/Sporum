import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Trophy,
  Flame,
  Dumbbell,
  Scale,
  Calendar,
  Search,
  Activity,
} from 'lucide-react';
import type { NutritionLog, UserPreferences, WorkoutLog } from '../types';
import { formatFullDateTr, formatShortDateTr, getTodayDateString, shiftDateString } from '../utils/date';
import {
  getExerciseVariantKey,
  getWeightModeShortLabel,
  normalizeEquipment,
  normalizeSetType,
} from '../utils/workoutHelpers';

interface OverviewHubProps {
  workouts: WorkoutLog[];
  nutritionLogs: Record<string, NutritionLog>;
  preferences: UserPreferences;
}

type PeriodFilter = '7d' | '30d' | 'all';

export const OverviewHub: React.FC<OverviewHubProps> = ({
  workouts,
  nutritionLogs,
  preferences,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [prSearch, setPrSearch] = useState('');

  const cutoffDate = useMemo(() => {
    const today = getTodayDateString();
    if (period === '7d') return shiftDateString(today, -6);
    if (period === '30d') return shiftDateString(today, -29);
    return null;
  }, [period]);

  const filteredWorkouts = useMemo(() => {
    if (!cutoffDate) return workouts;
    return workouts.filter((w) => w.date >= cutoffDate);
  }, [workouts, cutoffDate]);

  const filteredNutrition = useMemo(() => {
    const list = Object.values(nutritionLogs).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    if (!cutoffDate) return list;
    return list.filter((n) => n.date >= cutoffDate);
  }, [nutritionLogs, cutoffDate]);

  // Workout KPIs
  const workoutStats = useMemo(() => {
    let totalMinutes = 0;
    let totalVolume = 0;
    let totalSets = 0;

    for (const wo of filteredWorkouts) {
      totalMinutes += wo.durationMinutes || 0;
      for (const ex of wo.exercises) {
        if (ex.skipped) continue;
        for (const s of ex.sets) {
          if (s.completed && normalizeSetType(s.setType) !== 'warmup') {
            totalSets += 1;
            totalVolume += s.weight * s.reps;
          }
        }
      }
    }

    return {
      count: filteredWorkouts.length,
      totalMinutes,
      totalVolume: Math.round(totalVolume),
      totalSets,
    };
  }, [filteredWorkouts]);

  // Nutrition & Weight KPIs
  const nutritionStats = useMemo(() => {
    const daysWithMeals = filteredNutrition.filter(
      (n) => (n.meals?.length ?? 0) > 0
    );
    const nDays = daysWithMeals.length;

    const sum = daysWithMeals.reduce(
      (acc, log) => {
        for (const m of log.meals ?? []) {
          acc.calories += m.calories;
          acc.protein += m.protein;
          acc.carbs += m.carbs;
          acc.fat += m.fat;
        }
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const avgCalories = nDays > 0 ? Math.round(sum.calories / nDays) : 0;
    const avgProtein = nDays > 0 ? Math.round(sum.protein / nDays) : 0;
    const avgCarbs = nDays > 0 ? Math.round(sum.carbs / nDays) : 0;
    const avgFat = nDays > 0 ? Math.round(sum.fat / nDays) : 0;

    const weights = filteredNutrition
      .filter((n) => typeof n.bodyWeight === 'number' && n.bodyWeight > 0)
      .map((n) => ({ date: n.date, weight: n.bodyWeight! }));

    const latestWeight = weights.length > 0 ? weights[weights.length - 1].weight : null;
    const firstWeight = weights.length > 0 ? weights[0].weight : null;
    const weightDelta =
      latestWeight !== null && firstWeight !== null && weights.length >= 2
        ? Math.round((latestWeight - firstWeight) * 10) / 10
        : null;

    return {
      loggedDays: nDays,
      avgCalories,
      avgProtein,
      avgCarbs,
      avgFat,
      latestWeight,
      weightDelta,
    };
  }, [filteredNutrition]);

  // Daily Macro Chart Data
  const macroChartData = useMemo(() => {
    return filteredNutrition
      .filter((n) => (n.meals?.length ?? 0) > 0)
      .map((log) => {
        const totals = (log.meals ?? []).reduce(
          (acc, m) => ({
            protein: acc.protein + m.protein,
            carbs: acc.carbs + m.carbs,
            fat: acc.fat + m.fat,
            calories: acc.calories + m.calories,
          }),
          { protein: 0, carbs: 0, fat: 0, calories: 0 }
        );
        return {
          label: formatShortDateTr(log.date),
          protein: Math.round(totals.protein),
          carbs: Math.round(totals.carbs),
          fat: Math.round(totals.fat),
          calories: Math.round(totals.calories),
        };
      });
  }, [filteredNutrition]);

  // Personal Records (All-time across workouts, separated by equipment & excluding warmups/skipped)
  const personalRecords = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        equipment: string;
        weightModeLabel: string;
        muscleGroup?: string;
        maxWeight: number;
        bestRepsAtMax: number;
        best1RM: number;
        date: string;
      }
    >();

    for (const wo of workouts) {
      for (const ex of wo.exercises) {
        if (ex.skipped || !ex.name.trim()) continue;
        const eq = normalizeEquipment(ex.equipment);
        const key = getExerciseVariantKey(ex.name, eq);
        const weightModeLabel = getWeightModeShortLabel(ex.weightMode);

        for (const s of ex.sets) {
          if (normalizeSetType(s.setType) === 'warmup') continue;
          if (!s.completed && s.weight === 0) continue;
          const est1RM =
            s.reps > 0 ? Math.round(s.weight * (1 + s.reps / 30) * 10) / 10 : s.weight;
          const current = map.get(key);
          if (
            !current ||
            s.weight > current.maxWeight ||
            (s.weight === current.maxWeight && s.reps > current.bestRepsAtMax)
          ) {
            map.set(key, {
              key,
              name: ex.name.trim(),
              equipment: eq,
              weightModeLabel,
              muscleGroup: ex.muscleGroup,
              maxWeight: s.weight,
              bestRepsAtMax: s.reps,
              best1RM: Math.max(current?.best1RM ?? 0, est1RM),
              date: wo.date,
            });
          } else if (est1RM > current.best1RM) {
            current.best1RM = est1RM;
          }
        }
      }
    }

    const q = prSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.equipment.toLowerCase().includes(q)
      )
      .sort((a, b) => b.maxWeight - a.maxWeight);
  }, [workouts, prSearch]);

  // Unified Daily Timeline (Workout + Nutrition combined per date)
  const unifiedTimeline = useMemo(() => {
    const dateSet = new Set<string>();
    filteredWorkouts.forEach((w) => dateSet.add(w.date));
    filteredNutrition.forEach((n) => {
      if ((n.meals?.length ?? 0) > 0 || n.bodyWeight !== undefined) {
        dateSet.add(n.date);
      }
    });

    const dates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
    return dates.slice(0, 20).map((date) => {
      const dayWorkouts = filteredWorkouts.filter((w) => w.date === date);
      const dayNut = nutritionLogs[date];
      const mealsTotal = (dayNut?.meals ?? []).reduce(
        (acc, m) => ({
          calories: acc.calories + m.calories,
          protein: acc.protein + m.protein,
          carbs: acc.carbs + m.carbs,
          fat: acc.fat + m.fat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      );
      return {
        date,
        workouts: dayWorkouts,
        nutrition: dayNut,
        mealsTotal,
      };
    });
  }, [filteredWorkouts, filteredNutrition, nutritionLogs]);

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-zinc-300">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span className="font-medium">Spor &amp; Besin Özeti</span>
        </div>

        <div className="flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
          {(
            [
              { id: '7d', label: 'Son 7 Gün' },
              { id: '30d', label: 'Son 30 Gün' },
              { id: 'all', label: 'Tümü' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                period === item.id
                  ? 'bg-emerald-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Antrenmanlar</span>
            <Dumbbell className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">{workoutStats.count}</p>
          <p className="text-xs text-zinc-400">
            {workoutStats.totalSets} set • {workoutStats.totalMinutes} dk
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Toplam Hacim</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {workoutStats.totalVolume.toLocaleString('tr-TR')}{' '}
            <span className="text-sm font-normal text-zinc-400">kg</span>
          </p>
          <p className="text-xs text-zinc-400">Tamamlanan tüm setler</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Ort. Günlük Kalori</span>
            <Flame className="w-4 h-4 text-rose-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {nutritionStats.avgCalories.toLocaleString('tr-TR')}{' '}
            <span className="text-sm font-normal text-zinc-400">kcal</span>
          </p>
          <p className="text-xs text-zinc-400">
            Hedef: {preferences.targetCalories} • P: {nutritionStats.avgProtein}g • K:{' '}
            {nutritionStats.avgCarbs}g • Y: {nutritionStats.avgFat}g
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Güncel Kilo</span>
            <Scale className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white">
            {nutritionStats.latestWeight !== null
              ? `${nutritionStats.latestWeight} kg`
              : `${preferences.referenceBodyWeight} kg`}
          </p>
          <p className="text-xs text-zinc-400">
            {nutritionStats.weightDelta !== null
              ? `Dönem değişimi: ${
                  nutritionStats.weightDelta > 0 ? '+' : ''
                }${nutritionStats.weightDelta} kg`
              : `${nutritionStats.loggedDays} gün besin kaydı`}
          </p>
        </div>
      </div>

      {/* Daily Macro Breakdown Chart */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-base text-white">
            Günlük Makro Dağılımı (g)
          </h3>
          <span className="text-xs text-zinc-500">
            Protein / Karbonhidrat / Yağ
          </span>
        </div>

        {macroChartData.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-500">
            Seçili dönemde henüz beslenme kaydı yok.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={macroChartData}>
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
                <Bar dataKey="protein" name="Protein (g)" stackId="a" fill="#38bdf8" />
                <Bar dataKey="carbs" name="Karbonhidrat (g)" stackId="a" fill="#f59e0b" />
                <Bar dataKey="fat" name="Yağ (g)" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Personal Records (PR) Table */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h3 className="font-semibold text-base text-white">
              Kişisel Rekorlar (PR)
            </h3>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={prSearch}
              onChange={(e) => setPrSearch(e.target.value)}
              placeholder="Hareket ara..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {personalRecords.length === 0 ? (
          <p className="text-sm text-zinc-500 py-4 text-center">
            Kayıtlı antrenman verisi bulunamadı.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th className="pb-2.5 font-medium">Hareket</th>
                  <th className="pb-2.5 font-medium">En İyi Set</th>
                  <th className="pb-2.5 font-medium">Tahmini 1RM</th>
                  <th className="pb-2.5 font-medium text-right">Tarih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {personalRecords.slice(0, 15).map((pr) => (
                  <tr key={pr.key} className="hover:bg-zinc-950/40">
                    <td className="py-2.5 pr-3 font-medium text-white">
                      <div>{pr.name}</div>
                      <div className="text-[11px] text-zinc-400 font-normal">
                        {pr.equipment} • {pr.weightModeLabel}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-emerald-400 font-semibold">
                      {pr.maxWeight} kg × {pr.bestRepsAtMax}
                    </td>
                    <td className="py-2.5 pr-3 text-sky-400 font-medium">
                      {pr.best1RM} kg
                    </td>
                    <td className="py-2.5 text-right text-zinc-400">
                      {formatShortDateTr(pr.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Unified Daily Sport & Nutrition Log */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-emerald-400" />
          <h3 className="font-semibold text-base text-white">
            Günlük Birleşik Spor &amp; Besin Kayıtları
          </h3>
        </div>

        {unifiedTimeline.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">
            Seçili dönemde kayıt bulunamadı.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/80">
            {unifiedTimeline.map((row) => (
              <div
                key={row.date}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/90"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-white">
                      {formatFullDateTr(row.date)}
                    </span>
                    {row.nutrition?.bodyWeight !== undefined && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                        {row.nutrition.bodyWeight} kg
                      </span>
                    )}
                  </div>

                  {row.workouts.length > 0 ? (
                    <div className="flex flex-wrap gap-2 text-xs text-emerald-400">
                      {row.workouts.map((wo) => (
                        <span
                          key={wo.id}
                          className="inline-flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2 py-0.5"
                        >
                          <Dumbbell className="w-3 h-3" />
                          {wo.routineName} ({wo.durationMinutes} dk)
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">Antrenman kaydı yok</p>
                  )}
                </div>

                {row.mealsTotal.calories > 0 ? (
                  <div className="text-xs sm:text-right space-y-0.5">
                    <p className="font-semibold text-white">
                      {row.mealsTotal.calories} kcal
                    </p>
                    <p className="text-zinc-400">
                      P: {row.mealsTotal.protein}g • K: {row.mealsTotal.carbs}g • Y:{' '}
                      {row.mealsTotal.fat}g
                    </p>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-500">Besin kaydı yok</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
