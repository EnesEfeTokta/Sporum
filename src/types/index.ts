export type AppTab = 'workout' | 'program' | 'nutrition' | 'analytics' | 'settings';

export interface RoutineExercise {
  muscleGroup: string;
  name: string;
  targetSets: number;
  targetReps: string;
}

export interface RoutineDay {
  id: string;
  dayOrder: number; // 1 to 6
  name: string; // e.g., "Pull 1", "Dinlenme"
  isRestDay?: boolean;
  notes?: string;
  exercises: RoutineExercise[];
  updatedAt?: number;
}

export interface MealTemplate {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  order: number;
  createdAt?: number;
}

export interface WorkoutSet {
  setNumber: number;
  weight: number;
  reps: number;
  rir?: number;
  completed: boolean;
}

export interface WorkoutExercise {
  muscleGroup?: string;
  name: string;
  targetSets?: number;
  targetReps?: string;
  sets: WorkoutSet[];
}

export interface WorkoutLog {
  id: string;
  date: string; // YYYY-MM-DD
  dayOrder?: number; // 1-6
  routineName: string;
  durationMinutes: number;
  notes: string;
  exercises: WorkoutExercise[];
  createdAt: number;
}

export interface MealEntry {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  time: string; // HH:mm
}

export interface NutritionLog {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  bodyWeight?: number;
  meals: MealEntry[];
  updatedAt?: number;
}

export interface UserPreferences {
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  defaultRestSeconds: number;
  referenceBodyWeight: number;
  seeded?: boolean;
}

export type PhotoAngle = 'front' | 'side' | 'back';

export interface ProgressPhotoEntry {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  weightKg?: number;
  note?: string;
  front?: string;
  side?: string;
  back?: string;
  updatedAt: number;
}
