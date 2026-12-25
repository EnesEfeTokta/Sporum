import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Camera, Loader2 } from 'lucide-react';
import { auth, isFirebaseConfigured } from './lib/firebase';
import { getPhotoScheduleStatus } from './utils/photoSchedule';
import {
  ensureInitialSeed,
  savePreferences,
  subscribeExerciseSettings,
  subscribeMealTemplates,
  subscribeNutritionLogs,
  subscribePreferences,
  subscribeProgressPhotos,
  subscribeRoutines,
  subscribeWorkouts,
} from './services/firestoreService';
import { DEFAULT_PREFERENCES } from './data/defaultRoutines';
import type {
  AppTab,
  MealTemplate,
  NutritionLog,
  ProgressPhotoEntry,
  RoutineDay,
  UserPreferences,
  WorkoutLog,
} from './types';
import { LoginScreen } from './components/LoginScreen';
import { AppShell } from './components/AppShell';
import { WorkoutScreen } from './components/WorkoutScreen';
import { ProgramEditorScreen } from './components/ProgramEditorScreen';
import { NutritionScreen } from './components/NutritionScreen';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { RestTimerBar } from './components/RestTimerBar';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [activeTab, setActiveTab] = useState<AppTab>('workout');
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Firestore state
  const [routines, setRoutines] = useState<RoutineDay[]>([]);
  const [mealTemplates, setMealTemplates] = useState<MealTemplate[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [nutritionLogs, setNutritionLogs] = useState<Record<string, NutritionLog>>({});
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhotoEntry[]>([]);
  const [exerciseSettings, setExerciseSettings] = useState<Record<string, string>>({});
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  // Rest timer trigger
  const [restTimerTrigger, setRestTimerTrigger] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [analyticsInitialView, setAnalyticsInitialView] = useState<'overview' | 'charts' | 'photos'>('overview');

  const photoSchedule = useMemo(
    () => getPhotoScheduleStatus(progressPhotos),
    [progressPhotos]
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    setSyncError(null);

    // Seed 6-day routines & fixed meals on first login if empty
    ensureInitialSeed(uid).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Firestore bağlantı hatası.';
      setSyncError(msg);
    });

    const unsubRoutines = subscribeRoutines(uid, setRoutines, (err) => {
      setSyncError(err.message);
    });
    const unsubMeals = subscribeMealTemplates(uid, setMealTemplates);
    const unsubWorkouts = subscribeWorkouts(uid, setWorkouts);
    const unsubNutrition = subscribeNutritionLogs(uid, setNutritionLogs);
    const unsubPhotos = subscribeProgressPhotos(uid, setProgressPhotos);
    const unsubExSettings = subscribeExerciseSettings(uid, setExerciseSettings);
    const unsubPrefs = subscribePreferences(uid, setPreferences);

    return () => {
      unsubRoutines();
      unsubMeals();
      unsubWorkouts();
      unsubNutrition();
      unsubPhotos();
      unsubExSettings();
      unsubPrefs();
    };
  }, [user]);

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={(tab) => {
        if (tab !== 'analytics') setAnalyticsInitialView('overview');
        setActiveTab(tab);
      }}
      userEmail={user.email}
      isOffline={isOffline}
      onSignOut={handleSignOut}
    >
      {photoSchedule.shouldNotifyBanner && (
        <div className="mb-5 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-emerald-950/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm text-white">
                Haftalık Form Fotoğrafı Yükleme Günü Geldi!
              </p>
              <p className="text-xs text-emerald-200/80">
                {photoSchedule.isGraceDay
                  ? 'Bugün ertesi gün ek süresi (son gün) — gece yarısından sonra otomatik kapanacak.'
                  : 'Önden, yandan ve arkadan 3 fotoğrafını bugün veya yarın yükleyebilirsin.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnalyticsInitialView('photos');
              setActiveTab('analytics');
            }}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm shrink-0"
          >
            Fotoğraf Yükle
          </button>
        </div>
      )}

      {syncError && (
        <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs sm:text-sm text-rose-200">
          <p className="font-semibold">Firestore Erişim / Senkronizasyon Hatası</p>
          <p className="mt-1 text-rose-200/80">{syncError}</p>
        </div>
      )}

      {activeTab === 'workout' && (
        <WorkoutScreen
          uid={user.uid}
          routines={routines}
          workouts={workouts}
          exerciseSettings={exerciseSettings}
          onStartRestTimer={() => setRestTimerTrigger((k) => k + 1)}
        />
      )}

      {activeTab === 'program' && (
        <ProgramEditorScreen uid={user.uid} routines={routines} />
      )}

      {activeTab === 'nutrition' && (
        <NutritionScreen
          uid={user.uid}
          logsByDate={nutritionLogs}
          mealTemplates={mealTemplates}
          preferences={preferences}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsScreen
          uid={user.uid}
          workouts={workouts}
          nutritionLogs={nutritionLogs}
          progressPhotos={progressPhotos}
          preferences={preferences}
          initialSubView={analyticsInitialView}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsScreen
          uid={user.uid}
          userEmail={user.email}
          preferences={preferences}
          mealTemplates={mealTemplates}
          onSignOut={handleSignOut}
        />
      )}

      <RestTimerBar
        durationSeconds={preferences.defaultRestSeconds}
        triggerKey={restTimerTrigger}
        onChangeDefaultDuration={(sec) => {
          setPreferences((prev) => ({ ...prev, defaultRestSeconds: sec }));
          savePreferences(user.uid, { defaultRestSeconds: sec }).catch(() => {});
        }}
      />
    </AppShell>
  );
};

export default App;
