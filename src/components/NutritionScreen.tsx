import React, { useMemo, useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Scale,
  Trash2,
  Flame,
  Zap,
  Check,
} from 'lucide-react';
import type {
  MealEntry,
  MealTemplate,
  NutritionLog,
  UserPreferences,
} from '../types';
import {
  formatFullDateTr,
  getCurrentTimeString,
  getTodayDateString,
  shiftDateString,
} from '../utils/date';
import { upsertNutritionLog } from '../services/firestoreService';

interface NutritionScreenProps {
  uid: string;
  logsByDate: Record<string, NutritionLog>;
  mealTemplates: MealTemplate[];
  preferences: UserPreferences;
}

export const NutritionScreen: React.FC<NutritionScreenProps> = ({
  uid,
  logsByDate,
  mealTemplates,
  preferences,
}) => {
  const [selectedDate, setSelectedDate] = useState(getTodayDateString());
  const currentLog = logsByDate[selectedDate];

  const [weightInput, setWeightInput] = useState<string>('');
  const [weightSaved, setWeightSaved] = useState(false);

  // Custom meal form state
  const [mealName, setMealName] = useState('');
  const [mealCalories, setMealCalories] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');
  const [portionMultiplier, setPortionMultiplier] = useState('1');

  useEffect(() => {
    setWeightInput(
      currentLog?.bodyWeight !== undefined ? String(currentLog.bodyWeight) : ''
    );
    setWeightSaved(false);
  }, [selectedDate, currentLog?.bodyWeight]);

  const targets = {
    calories: currentLog?.targetCalories ?? preferences.targetCalories,
    protein: currentLog?.targetProtein ?? preferences.targetProtein,
    carbs: currentLog?.targetCarbs ?? preferences.targetCarbs,
    fat: currentLog?.targetFat ?? preferences.targetFat,
  };

  const meals = currentLog?.meals ?? [];

  const totals = useMemo(() => {
    return meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [meals]);

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (isNaN(parsed) || parsed <= 0) return;
    await upsertNutritionLog(
      uid,
      selectedDate,
      preferences,
      { bodyWeight: parsed },
      currentLog
    );
    setWeightSaved(true);
    window.setTimeout(() => setWeightSaved(false), 2000);
  };

  const handleQuickAddMeal = async (tpl: MealTemplate) => {
    const newEntry: MealEntry = {
      id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      calories: tpl.calories,
      protein: tpl.protein,
      carbs: tpl.carbs,
      fat: tpl.fat,
      time: getCurrentTimeString(),
    };
    await upsertNutritionLog(
      uid,
      selectedDate,
      preferences,
      { meals: [...meals, newEntry] },
      currentLog
    );
  };

  const handleAddCustomMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = mealName.trim();
    if (!trimmed) return;
    const mult = Math.max(0.1, parseFloat(portionMultiplier) || 1);
    const baseP = parseFloat(mealProtein) || 0;
    const baseC = parseFloat(mealCarbs) || 0;
    const baseF = parseFloat(mealFat) || 0;
    const rawCal = parseFloat(mealCalories);
    const baseCal =
      !isNaN(rawCal) && rawCal > 0 ? rawCal : baseP * 4 + baseC * 4 + baseF * 9;

    const p = Math.round(baseP * mult);
    const c = Math.round(baseC * mult);
    const f = Math.round(baseF * mult);
    const cal = Math.round(baseCal * mult);

    const newEntry: MealEntry = {
      id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: mult !== 1 ? `${trimmed} (×${mult})` : trimmed,
      calories: cal,
      protein: p,
      carbs: c,
      fat: f,
      time: getCurrentTimeString(),
    };

    await upsertNutritionLog(
      uid,
      selectedDate,
      preferences,
      { meals: [...meals, newEntry] },
      currentLog
    );

    setMealName('');
    setMealCalories('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
    setPortionMultiplier('1');
  };

  const handleDeleteMeal = async (mealId: string) => {
    await upsertNutritionLog(
      uid,
      selectedDate,
      preferences,
      { meals: meals.filter((m) => m.id !== mealId) },
      currentLog
    );
  };

  const macroBars = [
    {
      label: 'Kalori',
      current: totals.calories,
      target: targets.calories,
      unit: 'kcal',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-400',
    },
    {
      label: 'Protein',
      current: totals.protein,
      target: targets.protein,
      unit: 'g',
      barClass: 'bg-sky-500',
      textClass: 'text-sky-400',
    },
    {
      label: 'Karbonhidrat',
      current: totals.carbs,
      target: targets.carbs,
      unit: 'g',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-400',
    },
    {
      label: 'Yağ',
      current: totals.fat,
      target: targets.fat,
      unit: 'g',
      barClass: 'bg-rose-500',
      textClass: 'text-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Date Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Beslenme &amp; Kilo</h2>
          <p className="text-sm text-zinc-400">{formatFullDateTr(selectedDate)}</p>
        </div>

        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateString(d, -1))}
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-zinc-800 flex items-center justify-center text-zinc-300"
            aria-label="Önceki gün"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="bg-transparent text-xs sm:text-sm font-medium text-zinc-200 px-2 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateString(d, 1))}
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-zinc-800 flex items-center justify-center text-zinc-300"
            aria-label="Sonraki gün"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Macro Progress Bars + Weight Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-emerald-400" />
              Günlük Hedefler
            </span>
            <span className="text-xs text-zinc-400">
              Kalan:{' '}
              <strong className="text-zinc-200">
                {Math.max(0, targets.calories - totals.calories)} kcal
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {macroBars.map((bar) => {
              const pct =
                bar.target > 0
                  ? Math.min(100, Math.round((bar.current / bar.target) * 100))
                  : 0;
              return (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-zinc-300">{bar.label}</span>
                    <span>
                      <span className={`font-bold ${bar.textClass}`}>{bar.current}</span>
                      <span className="text-zinc-500">
                        {' '}
                        / {bar.target} {bar.unit}
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${bar.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Morning Weight */}
        <form
          onSubmit={handleSaveWeight}
          className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-sky-400" />
              Sabah Kilosu
            </span>
            <span className="text-xs text-zinc-500">
              Ref: {preferences.referenceBodyWeight} kg
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="20"
                max="300"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder={String(preferences.referenceBodyWeight)}
                className="w-full min-h-[48px] px-3.5 pr-10 rounded-xl bg-zinc-950 border border-zinc-800 text-lg font-bold text-white focus:outline-none focus:border-sky-500"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500 font-medium">
                kg
              </span>
            </div>
            <button
              type="submit"
              className="min-h-[48px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm flex items-center gap-1.5 shrink-0"
            >
              {weightSaved ? <Check className="w-4 h-4" /> : 'Kaydet'}
            </button>
          </div>

          <p className="text-[11px] text-zinc-500">
            Grafikler sekmesinde kalori alımınla birlikte kilo trendini izleyebilirsin.
          </p>
        </form>
      </div>

      {/* Fixed Meals Quick Add (Horizontal Scrollable) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            Sabit Öğünler (Tek Tıkla Ekle)
          </h3>
        </div>

        {mealTemplates.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Sabit öğün şablonu yok. Ayarlar sekmesinden ekleyebilirsiniz.
          </p>
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
            {mealTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleQuickAddMeal(tpl)}
                className="snap-start shrink-0 w-64 text-left rounded-2xl border border-zinc-800 bg-zinc-900/80 hover:border-emerald-500/50 hover:bg-zinc-900 p-3.5 transition-all space-y-2 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-sm text-white line-clamp-2">
                    {tpl.name}
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-zinc-950 flex items-center justify-center shrink-0 transition-colors">
                    <Plus className="w-4 h-4" />
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="font-semibold text-emerald-400">{tpl.calories} kcal</span>
                  <span>•</span>
                  <span>P: {tpl.protein}g</span>
                  <span>K: {tpl.carbs}g</span>
                  <span>Y: {tpl.fat}g</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Custom Meal / Gramaj Form + Today's Meal List */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <form
          onSubmit={handleAddCustomMeal}
          className="lg:col-span-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3 h-fit"
        >
          <h3 className="text-sm font-semibold text-white">Özel Öğün / Gramaj Ekle</h3>

          <input
            type="text"
            required
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
            placeholder="Öğün adı (örn. 200g Somon + Salata)"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Protein (g)</label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={mealProtein}
                onChange={(e) => setMealProtein(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Karbonhidrat (g)</label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={mealCarbs}
                onChange={(e) => setMealCarbs(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Yağ (g)</label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={mealFat}
                onChange={(e) => setMealFat(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">
                Kalori (boşsa oto)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={mealCalories}
                onChange={(e) => setMealCalories(e.target.value)}
                placeholder="Otomatik"
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-28">
              <label className="text-[11px] text-zinc-400 block mb-1">Porsiyon (×)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0.25"
                value={portionMultiplier}
                onChange={(e) => setPortionMultiplier(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="flex-1 min-h-[44px] mt-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Öğünü Ekle
            </button>
          </div>
        </form>

        {/* Meals List */}
        <div className="lg:col-span-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Günün Öğünleri ({meals.length})
            </h3>
            <span className="text-xs text-zinc-400">{totals.calories} kcal</span>
          </div>

          {meals.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              Bugün henüz öğün eklenmedi. Yukarıdaki sabit öğünlerden tek tıkla ekleyebilirsin.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {meals.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 flex items-center justify-between gap-3 hover:bg-zinc-900/80"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-white truncate">
                        {m.name}
                      </span>
                      <span className="text-[11px] text-zinc-500 shrink-0">{m.time}</span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      <span className="text-emerald-400 font-medium">{m.calories} kcal</span>
                      {' • '}P: {m.protein}g • K: {m.carbs}g • Y: {m.fat}g
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeal(m.id)}
                    className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center shrink-0"
                    title="Öğünü Sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
