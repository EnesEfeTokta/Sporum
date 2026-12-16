import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth, isFirebaseConfigured } from './lib/firebase';
import {
  ensureInitialSeed,
  savePreferences,
  subscribeMealTemplates,
  subscribeNutritionLogs,
  subscribePreferences,
  subscribeRoutines,
  subscribeWorkouts,
} from './services/firestoreService';
import { DEFAULT_PREFERENCES } from './data/defaultRoutines';
import type {
  AppTab,
  MealTemplate,
  NutritionLog,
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
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);

  // Rest timer trigger
  const [restTimerTrigger, setRestTimerTrigger] = useState(0);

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

    // Seed 6-day routines & fixed meals on first login if empty
    ensureInitialSeed(uid).catch(() => {});

    const unsubRoutines = subscribeRoutines(uid, setRoutines);
    const unsubMeals = subscribeMealTemplates(uid, setMealTemplates);
    const unsubWorkouts = subscribeWorkouts(uid, setWorkouts);
    const unsubNutrition = subscribeNutritionLogs(uid, setNutritionLogs);
    const unsubPrefs = subscribePreferences(uid, setPreferences);

    return () => {
      unsubRoutines();
      unsubMeals();
      unsubWorkouts();
      unsubNutrition();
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
      onTabChange={setActiveTab}
      userEmail={user.email}
      isOffline={isOffline}
      onSignOut={handleSignOut}
    >
      {activeTab === 'workout' && (
        <WorkoutScreen
          uid={user.uid}
          routines={routines}
          workouts={workouts}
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
        <AnalyticsScreen workouts={workouts} nutritionLogs={nutritionLogs} />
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
