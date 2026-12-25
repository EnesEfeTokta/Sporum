import React, { useState, useEffect } from 'react';
import {
  Download,
  LogOut,
  Plus,
  Trash2,
  Sparkles,
  Save,
  Check,
  RefreshCw,
} from 'lucide-react';
import type { MealTemplate, UserPreferences } from '../types';
import {
  deleteMealTemplate,
  exportAllUserData,
  realignWorkoutCycle,
  saveMealTemplate,
  savePreferences,
  seedDefaultRoutinesAndMeals,
} from '../services/firestoreService';

interface SettingsScreenProps {
  uid: string;
  userEmail: string | null;
  preferences: UserPreferences;
  mealTemplates: MealTemplate[];
  onSignOut: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  uid,
  userEmail,
  preferences,
  mealTemplates,
  onSignOut,
}) => {
  const [targetCalories, setTargetCalories] = useState(String(preferences.targetCalories));
  const [targetProtein, setTargetProtein] = useState(String(preferences.targetProtein));
  const [targetCarbs, setTargetCarbs] = useState(String(preferences.targetCarbs));
  const [targetFat, setTargetFat] = useState(String(preferences.targetFat));
  const [defaultRest, setDefaultRest] = useState(String(preferences.defaultRestSeconds));
  const [refWeight, setRefWeight] = useState(String(preferences.referenceBodyWeight));
  const [prefsSaved, setPrefsSaved] = useState(false);

  // Meal Template Editor
  const [mealName, setMealName] = useState('');
  const [mealCal, setMealCal] = useState('');
  const [mealPro, setMealPro] = useState('');
  const [mealCarb, setMealCarb] = useState('');
  const [mealFat, setMealFat] = useState('');

  const [exporting, setExporting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [realigning, setRealigning] = useState(false);
  const [realignNote, setRealignNote] = useState<string | null>(null);

  useEffect(() => {
    setTargetCalories(String(preferences.targetCalories));
    setTargetProtein(String(preferences.targetProtein));
    setTargetCarbs(String(preferences.targetCarbs));
    setTargetFat(String(preferences.targetFat));
    setDefaultRest(String(preferences.defaultRestSeconds));
    setRefWeight(String(preferences.referenceBodyWeight));
  }, [preferences]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePreferences(uid, {
      targetCalories: Number(targetCalories) || 3000,
      targetProtein: Number(targetProtein) || 165,
      targetCarbs: Number(targetCarbs) || 380,
      targetFat: Number(targetFat) || 85,
      defaultRestSeconds: Number(defaultRest) || 90,
      referenceBodyWeight: Number(refWeight) || 73,
    });
    setPrefsSaved(true);
    window.setTimeout(() => setPrefsSaved(false), 2000);
  };

  const handleAddMealTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim()) return;
    const p = Number(mealPro) || 0;
    const c = Number(mealCarb) || 0;
    const f = Number(mealFat) || 0;
    const cal = Number(mealCal) || p * 4 + c * 4 + f * 9;
    await saveMealTemplate(uid, {
      name: mealName.trim(),
      protein: p,
      carbs: c,
      fat: f,
      calories: cal,
      order: mealTemplates.length + 1,
    });
    setMealName('');
    setMealCal('');
    setMealPro('');
    setMealCarb('');
    setMealFat('');
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const json = await exportAllUserData(uid);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sporum-yedek-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultRoutinesAndMeals(uid);
    } finally {
      setSeeding(false);
    }
  };

  const handleRealign = async () => {
    setRealigning(true);
    setRealignNote(null);
    try {
      const { removedRestLogs } = await realignWorkoutCycle(uid);
      setRealignNote(
        removedRestLogs > 0
          ? `5'li döngü hizalandı ve ${removedRestLogs} dinlenme kaydı temizlendi.`
          : "5'li aktif antrenman döngüsü hizalandı."
      );
    } finally {
      setRealigning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Ayarlar &amp; Yedekleme</h2>
          <p className="text-sm text-zinc-400">
            Günlük makro hedeflerini, sabit öğün şablonlarını ve veri yedeklerini yönet.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] px-4 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-sm font-medium flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Kilitle (Çıkış Yap)
        </button>
      </div>

      {/* Macro & General Preferences */}
      <form
        onSubmit={handleSavePreferences}
        className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-base text-white">Günlük Hedefler &amp; Sayaç</h3>
          <span className="text-xs text-zinc-500">{userEmail}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Kalori (kcal)</label>
            <input
              type="number"
              inputMode="numeric"
              value={targetCalories}
              onChange={(e) => setTargetCalories(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Protein (g)</label>
            <input
              type="number"
              inputMode="numeric"
              value={targetProtein}
              onChange={(e) => setTargetProtein(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Karbonhidrat (g)</label>
            <input
              type="number"
              inputMode="numeric"
              value={targetCarbs}
              onChange={(e) => setTargetCarbs(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Yağ (g)</label>
            <input
              type="number"
              inputMode="numeric"
              value={targetFat}
              onChange={(e) => setTargetFat(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Varsayılan Dinlenme (sn)</label>
            <input
              type="number"
              inputMode="numeric"
              value={defaultRest}
              onChange={(e) => setDefaultRest(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-400 block mb-1">Referans Kilo (kg)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={refWeight}
              onChange={(e) => setRefWeight(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm inline-flex items-center gap-2"
        >
          {prefsSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {prefsSaved ? 'Kaydedildi' : 'Hedefleri Kaydet'}
        </button>
      </form>

      {/* Meal Templates Management */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-4">
        <h3 className="font-semibold text-base text-white">Sabit Öğün Şablonları</h3>

        <form onSubmit={handleAddMealTemplate} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <input
            type="text"
            required
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
            placeholder="Öğün adı"
            className="col-span-2 sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
          />
          <input
            type="number"
            inputMode="numeric"
            value={mealPro}
            onChange={(e) => setMealPro(e.target.value)}
            placeholder="Pro (g)"
            className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
          />
          <input
            type="number"
            inputMode="numeric"
            value={mealCarb}
            onChange={(e) => setMealCarb(e.target.value)}
            placeholder="Karb (g)"
            className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
          />
          <input
            type="number"
            inputMode="numeric"
            value={mealFat}
            onChange={(e) => setMealFat(e.target.value)}
            placeholder="Yağ (g)"
            className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Ekle
          </button>
        </form>

        <div className="divide-y divide-zinc-800/80">
          {mealTemplates.map((tpl) => (
            <div key={tpl.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-sm text-white">{tpl.name}</p>
                <p className="text-xs text-zinc-400">
                  {tpl.calories} kcal • P: {tpl.protein}g • K: {tpl.carbs}g • Y: {tpl.fat}g
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteMealTemplate(uid, tpl.id)}
                className="min-h-[40px] min-w-[40px] rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Backup & Seed Actions */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-base text-white">Veri Yedekleme &amp; Döngü Hizalama</h3>
            <p className="text-xs text-zinc-400">
              Eski 6'lı döngüyü mevcut hareketlerini koruyarak 5'li aktif kuyruğa çevir veya JSON yedeği indir.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={realigning}
              onClick={handleRealign}
              className="min-h-[44px] px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-sm font-medium flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${realigning ? 'animate-spin' : ''}`} />
              {realigning ? 'Hizalanıyor...' : 'Döngüyü Yeniden Hizala'}
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
              className="min-h-[44px] px-4 rounded-xl border border-zinc-700 hover:bg-zinc-800 text-zinc-200 text-sm font-medium flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              {seeding ? 'Yükleniyor...' : 'Varsayılan Programı Yükle'}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportJson}
              className="min-h-[44px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Hazırlanıyor...' : 'JSON Dışa Aktar'}
            </button>
          </div>
        </div>
        {realignNote && (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {realignNote}
          </p>
        )}
      </div>
    </div>
  );
};
