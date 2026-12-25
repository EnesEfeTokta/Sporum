import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_MEAL_TEMPLATES,
  DEFAULT_PREFERENCES,
  DEFAULT_ROUTINES,
} from '../data/defaultRoutines';
import {
  isRestWorkoutLog,
  normalizeEquipment,
  normalizeSetType,
} from '../utils/workoutHelpers';
import { getTodayDateString } from '../utils/date';
import type {
  MealEntry,
  MealTemplate,
  NutritionLog,
  ProgressPhotoEntry,
  RoutineDay,
  UserPreferences,
  WorkoutLog,
} from '../types';

// --- Subscriptions ---

export function subscribeRoutines(
  uid: string,
  onData: (routines: RoutineDay[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'routines'));
  return onSnapshot(
    q,
    (snap) => {
      const list: RoutineDay[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Omit<RoutineDay, 'id'>;
        list.push({ ...data, id: docSnap.id });
      });
      list.sort((a, b) => a.dayOrder - b.dayOrder);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeMealTemplates(
  uid: string,
  onData: (mealTemplates: MealTemplate[]) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'meal_templates'));
  return onSnapshot(q, (snap) => {
    const list: MealTemplate[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Omit<MealTemplate, 'id'>;
      list.push({ ...data, id: docSnap.id });
    });
    list.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    onData(list);
  });
}

export function subscribeWorkouts(
  uid: string,
  onData: (workouts: WorkoutLog[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'workouts'),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, (snap) => {
    const list: WorkoutLog[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Omit<WorkoutLog, 'id'>;
      const normalizedExercises = (data.exercises ?? []).map((ex) => ({
        ...ex,
        equipment: normalizeEquipment(ex.equipment),
        weightMode: ex.weightMode ?? 'total',
        skipped: Boolean(ex.skipped),
        sets: (ex.sets ?? []).map((s, idx) => ({
          ...s,
          setNumber: s.setNumber ?? idx + 1,
          setType: normalizeSetType(s.setType),
        })),
      }));
      list.push({ ...data, exercises: normalizedExercises, id: docSnap.id });
    });
    onData(list);
  });
}

export function subscribeNutritionLogs(
  uid: string,
  onData: (logs: Record<string, NutritionLog>) => void
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'nutrition_logs'));
  return onSnapshot(q, (snap) => {
    const map: Record<string, NutritionLog> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Omit<NutritionLog, 'id'>;
      map[docSnap.id] = { ...data, id: docSnap.id };
    });
    onData(map);
  });
}

export function subscribePreferences(
  uid: string,
  onData: (prefs: UserPreferences) => void
): Unsubscribe {
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      onData({ ...DEFAULT_PREFERENCES, ...(snap.data() as Partial<UserPreferences>) });
    } else {
      onData(DEFAULT_PREFERENCES);
    }
  });
}

// --- Seeding ---

export async function ensureInitialSeed(uid: string): Promise<void> {
  const [routinesSnap, mealsSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'routines')),
    getDocs(collection(db, 'users', uid, 'meal_templates')),
  ]);

  const batch = writeBatch(db);
  const now = Date.now();
  let hasWrites = false;

  if (routinesSnap.empty) {
    DEFAULT_ROUTINES.forEach((r) => {
      const ref = doc(db, 'users', uid, 'routines', `day_${r.dayOrder}`);
      batch.set(ref, { ...r, updatedAt: now });
    });
    hasWrites = true;
  }

  if (mealsSnap.empty) {
    DEFAULT_MEAL_TEMPLATES.forEach((tpl, idx) => {
      const ref = doc(db, 'users', uid, 'meal_templates', `meal_default_${idx + 1}`);
      batch.set(ref, { ...tpl, createdAt: now });
    });
    hasWrites = true;
  }

  if (hasWrites) {
    const prefRef = doc(db, 'users', uid, 'settings', 'preferences');
    batch.set(prefRef, DEFAULT_PREFERENCES, { merge: true });
    await batch.commit();
  }
}

export async function seedDefaultRoutinesAndMeals(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const now = Date.now();

  DEFAULT_ROUTINES.forEach((r) => {
    const ref = doc(db, 'users', uid, 'routines', `day_${r.dayOrder}`);
    batch.set(ref, { ...r, updatedAt: now });
  });

  DEFAULT_MEAL_TEMPLATES.forEach((tpl, idx) => {
    const ref = doc(db, 'users', uid, 'meal_templates', `meal_default_${idx + 1}`);
    batch.set(ref, { ...tpl, createdAt: now });
  });

  const prefRef = doc(db, 'users', uid, 'settings', 'preferences');
  batch.set(prefRef, DEFAULT_PREFERENCES, { merge: true });

  await batch.commit();
}

/**
 * Migrates any legacy 6-day routine (with fixed Rest Day) into the 5-day active queue
 * while preserving user-customized exercises, and removes today's / 2026-12-25 unnecessary Rest Day logs.
 */
export async function realignWorkoutCycle(
  uid: string
): Promise<{ removedRestLogs: number }> {
  const [routinesSnap, workoutsSnap] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'routines')),
    getDocs(collection(db, 'users', uid, 'workouts')),
  ]);

  const existingActive: RoutineDay[] = [];
  routinesSnap.forEach((d) => {
    const data = d.data() as Omit<RoutineDay, 'id'>;
    if (!data.isRestDay && !data.name.toLowerCase().includes('dinlenme')) {
      existingActive.push({ ...data, id: d.id });
    }
  });
  existingActive.sort((a, b) => a.dayOrder - b.dayOrder);

  const nextRoutines: Omit<RoutineDay, 'id'>[] =
    existingActive.length >= 5
      ? existingActive.slice(0, 5).map((r, idx) => ({
          dayOrder: idx + 1,
          name: r.name,
          isRestDay: false,
          exercises: r.exercises,
        }))
      : DEFAULT_ROUTINES.map((def, idx) => {
          const match = existingActive.find(
            (e) => e.name.trim().toLowerCase() === def.name.trim().toLowerCase()
          );
          return {
            dayOrder: idx + 1,
            name: match?.name ?? def.name,
            isRestDay: false,
            exercises: match?.exercises ?? def.exercises,
          };
        });

  const batch = writeBatch(db);
  const now = Date.now();

  // Delete all existing routine docs and write clean day_1..day_5
  routinesSnap.forEach((d) => {
    batch.delete(d.ref);
  });

  nextRoutines.forEach((r) => {
    const ref = doc(db, 'users', uid, 'routines', `day_${r.dayOrder}`);
    batch.set(ref, { ...r, updatedAt: now });
  });

  // Remove unnecessary Dinlenme logs on 2026-12-25 or today
  const today = getTodayDateString();
  let removedRestLogs = 0;
  workoutsSnap.forEach((d) => {
    const data = d.data() as Omit<WorkoutLog, 'id'>;
    const wo: WorkoutLog = { ...data, id: d.id };
    if (isRestWorkoutLog(wo) && (wo.date === '2026-12-25' || wo.date === today)) {
      batch.delete(d.ref);
      removedRestLogs += 1;
    }
  });

  await batch.commit();
  return { removedRestLogs };
}

// --- Routines CRUD ---

export async function saveRoutineDay(
  uid: string,
  routine: RoutineDay
): Promise<void> {
  const ref = doc(db, 'users', uid, 'routines', routine.id);
  const { id: _ignored, ...payload } = routine;
  await setDoc(ref, { ...payload, updatedAt: Date.now() });
}

// --- Meal Templates CRUD ---

export async function saveMealTemplate(
  uid: string,
  template: Omit<MealTemplate, 'id'> & { id?: string }
): Promise<string> {
  const id = template.id || `meal_${Date.now()}`;
  const ref = doc(db, 'users', uid, 'meal_templates', id);
  const { id: _ignored, ...payload } = template;
  await setDoc(ref, { ...payload, createdAt: payload.createdAt ?? Date.now() });
  return id;
}

export async function deleteMealTemplate(
  uid: string,
  templateId: string
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'meal_templates', templateId));
}

// --- Workouts CRUD ---

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        result[k] = stripUndefined(v);
      }
    }
    return result as T;
  }
  return value;
}

export async function saveWorkoutLog(
  uid: string,
  workout: Omit<WorkoutLog, 'id'> & { id?: string }
): Promise<string> {
  const id = workout.id || `wo_${Date.now()}`;
  const ref = doc(db, 'users', uid, 'workouts', id);
  const { id: _ignored, ...payload } = workout;
  await setDoc(ref, stripUndefined(payload));
  return id;
}

export async function deleteWorkoutLog(uid: string, workoutId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
}

// --- Nutrition CRUD ---

export async function upsertNutritionLog(
  uid: string,
  date: string,
  prefs: UserPreferences,
  partial: Partial<Omit<NutritionLog, 'id' | 'date'>> & { meals?: MealEntry[] },
  existing?: NutritionLog
): Promise<void> {
  const ref = doc(db, 'users', uid, 'nutrition_logs', date);
  const nextDoc: Omit<NutritionLog, 'id'> = {
    date,
    targetCalories: existing?.targetCalories ?? prefs.targetCalories,
    targetProtein: existing?.targetProtein ?? prefs.targetProtein,
    targetCarbs: existing?.targetCarbs ?? prefs.targetCarbs,
    targetFat: existing?.targetFat ?? prefs.targetFat,
    meals: partial.meals ?? existing?.meals ?? [],
    updatedAt: Date.now(),
    ...(partial.bodyWeight !== undefined
      ? { bodyWeight: partial.bodyWeight }
      : existing?.bodyWeight !== undefined
      ? { bodyWeight: existing.bodyWeight }
      : {}),
  };
  await setDoc(ref, nextDoc);
}

// --- Preferences ---

export async function savePreferences(
  uid: string,
  prefs: Partial<UserPreferences>
): Promise<void> {
  const ref = doc(db, 'users', uid, 'settings', 'preferences');
  await setDoc(ref, prefs, { merge: true });
}

// --- Exercise Machine/Bench Settings ---

export function subscribeExerciseSettings(
  uid: string,
  onData: (settings: Record<string, string>) => void
): Unsubscribe {
  const ref = doc(db, 'users', uid, 'settings', 'exercise_settings');
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      onData(snap.data() as Record<string, string>);
    } else {
      onData({});
    }
  });
}

export async function saveExerciseSetting(
  uid: string,
  variantKey: string,
  settingText: string
): Promise<void> {
  const ref = doc(db, 'users', uid, 'settings', 'exercise_settings');
  await setDoc(ref, { [variantKey]: settingText.trim() }, { merge: true });
}

// --- Progress Photos CRUD ---

export function subscribeProgressPhotos(
  uid: string,
  onData: (entries: ProgressPhotoEntry[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'progress_photos'),
    orderBy('date', 'desc')
  );
  return onSnapshot(q, (snap) => {
    const list: ProgressPhotoEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Omit<ProgressPhotoEntry, 'id'>;
      list.push({ ...data, id: docSnap.id });
    });
    onData(list);
  });
}

export async function saveProgressPhotoEntry(
  uid: string,
  entry: ProgressPhotoEntry
): Promise<void> {
  const ref = doc(db, 'users', uid, 'progress_photos', entry.id);
  const { id: _ignored, ...payload } = entry;
  await setDoc(ref, { ...payload, updatedAt: Date.now() });
}

export async function deleteProgressPhotoEntry(
  uid: string,
  entryId: string
): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'progress_photos', entryId));
}

// --- JSON Export ---

export async function exportAllUserData(uid: string): Promise<string> {
  const [
    routinesSnap,
    mealTemplatesSnap,
    workoutsSnap,
    nutritionSnap,
    photosSnap,
    settingsSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'routines')),
    getDocs(collection(db, 'users', uid, 'meal_templates')),
    getDocs(collection(db, 'users', uid, 'workouts')),
    getDocs(collection(db, 'users', uid, 'nutrition_logs')),
    getDocs(collection(db, 'users', uid, 'progress_photos')),
    getDocs(collection(db, 'users', uid, 'settings')),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    uid,
    routines: routinesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    meal_templates: mealTemplatesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    workouts: workoutsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    nutrition_logs: nutritionSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    progress_photos: photosSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    settings: settingsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };

  return JSON.stringify(payload, null, 2);
}
