import type {
  MealTemplate,
  RoutineDay,
  UserPreferences,
} from '../types';

export const DEFAULT_PREFERENCES: UserPreferences = {
  targetCalories: 3000,
  targetProtein: 165,
  targetCarbs: 380,
  targetFat: 85,
  defaultRestSeconds: 90,
  referenceBodyWeight: 73,
  seeded: true,
};

export const DEFAULT_ROUTINES: Omit<RoutineDay, 'id'>[] = [
  {
    dayOrder: 1,
    name: 'Pull 1',
    isRestDay: false,
    exercises: [
      { muscleGroup: 'Sırt', name: 'Lat Pulldown', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Sırt', name: 'Seated Cable Row (Geniş veya Orta Tutuş)', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Sırt', name: 'Dumbbell / Cable Pullover', targetSets: 3, targetReps: '10-12' },
      { muscleGroup: 'Omuz', name: 'Face Pull (Arka Omuz)', targetSets: 3, targetReps: '12-15' },
      { muscleGroup: 'Biceps', name: 'Preacher Curl', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Biceps', name: 'Hammer Curl', targetSets: 3, targetReps: '8-10' },
    ],
  },
  {
    dayOrder: 2,
    name: 'Push 1',
    isRestDay: false,
    exercises: [
      { muscleGroup: 'Göğüs', name: 'Incline Bench Press (Makine veya Serbest)', targetSets: 3, targetReps: '8-12' },
      { muscleGroup: 'Göğüs', name: 'Chest Fly (Pec Deck veya Cable)', targetSets: 3, targetReps: '10-12' },
      { muscleGroup: 'Omuz', name: 'Overhead Press (Makine veya Dambıl)', targetSets: 3, targetReps: '8-12' },
      { muscleGroup: 'Omuz', name: 'Lateral Raise (Dambıl veya Cable)', targetSets: 3, targetReps: '12-15' },
      { muscleGroup: 'Triceps', name: 'Triceps Pushdown', targetSets: 3, targetReps: '10-12' },
    ],
  },
  {
    dayOrder: 3,
    name: 'Dinlenme (Rest Day)',
    isRestDay: true,
    notes: 'Dinlenme ve toparlanma günü. İsteğe bağlı hafif kardiyo veya esneme.',
    exercises: [],
  },
  {
    dayOrder: 4,
    name: 'Pull 2',
    isRestDay: false,
    exercises: [
      { muscleGroup: 'Sırt', name: 'Barbell Row (veya T-Bar Row)', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Sırt', name: 'Dar Tutuş Row (Close-Grip Cable Row)', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Sırt', name: 'Lat Pulldown', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Omuz', name: 'Reverse Pec Deck (Arka Omuz)', targetSets: 3, targetReps: '12-15' },
      { muscleGroup: 'Biceps', name: 'Preacher Curl', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Biceps', name: 'Hammer Curl', targetSets: 3, targetReps: '8-10' },
    ],
  },
  {
    dayOrder: 5,
    name: 'Push 2',
    isRestDay: false,
    exercises: [
      { muscleGroup: 'Göğüs', name: 'Flat Chest Press (Makine veya Bench)', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Göğüs', name: 'Incline Fly (Dambıl veya Cable)', targetSets: 3, targetReps: '10-12' },
      { muscleGroup: 'Omuz', name: 'Overhead Press', targetSets: 3, targetReps: '8-12' },
      { muscleGroup: 'Omuz', name: 'Lateral Raise', targetSets: 3, targetReps: '12-15' },
      { muscleGroup: 'Triceps', name: 'Overhead Triceps Extension (Halat veya Dambıl)', targetSets: 3, targetReps: '10-12' },
    ],
  },
  {
    dayOrder: 6,
    name: 'Legs',
    isRestDay: false,
    exercises: [
      { muscleGroup: 'Bacak', name: 'Squat (veya Hack Squat)', targetSets: 3, targetReps: '6-10' },
      { muscleGroup: 'Bacak', name: 'Romanian Deadlift (RDL) (Arka Bacak & Kalça)', targetSets: 3, targetReps: '8-10' },
      { muscleGroup: 'Bacak', name: 'Leg Press', targetSets: 3, targetReps: '8-12' },
      { muscleGroup: 'Bacak', name: 'Leg Curl', targetSets: 3, targetReps: '10-12' },
      { muscleGroup: 'Bacak', name: 'Calf Raise', targetSets: 3, targetReps: '12-15' },
    ],
  },
];

export const DEFAULT_MEAL_TEMPLATES: Omit<MealTemplate, 'id'>[] = [
  {
    name: '300g Tavuk Göğsü + Pirinç Pilavı',
    protein: 95,
    carbs: 85,
    fat: 8,
    calories: 790,
    order: 1,
  },
  {
    name: 'Yulaf + Yumurta + Fıstık Ezmesi Kahvaltısı',
    protein: 38,
    carbs: 65,
    fat: 24,
    calories: 630,
    order: 2,
  },
  {
    name: 'Whey Protein + Süt/Su',
    protein: 25,
    carbs: 4,
    fat: 2,
    calories: 135,
    order: 3,
  },
];
