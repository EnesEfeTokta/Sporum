import type { SetType, WeightUnitMode } from '../types';

export function normalizeEquipment(equipment?: string): string {
  const trimmed = equipment?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Genel';
}

export function normalizeSetType(setType?: SetType): SetType {
  return setType ?? 'normal';
}

export function getExerciseVariantKey(name: string, equipment?: string): string {
  return `${name.trim().toLowerCase()}::${normalizeEquipment(equipment).toLowerCase()}`;
}

export function formatExerciseVariantLabel(name: string, equipment?: string): string {
  return `${name.trim()} — ${normalizeEquipment(equipment)}`;
}

export function getWeightModeLabel(mode?: WeightUnitMode): string {
  if (mode === 'per_hand') return 'Tek El (kg)';
  if (mode === 'bodyweight_plus') return 'Vücut Ağırlığı (+kg)';
  return 'Toplam (kg)';
}

export function getWeightModeShortLabel(mode?: WeightUnitMode): string {
  if (mode === 'per_hand') return 'Tek El';
  if (mode === 'bodyweight_plus') return 'VA +kg';
  return 'Toplam';
}

export function inferEquipmentFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('dambıl') || lower.includes('dumbbell') || lower.includes('hammer curl')) {
    return 'Dambıl';
  }
  if (lower.includes('cable') || lower.includes('pulldown') || lower.includes('pushdown') || lower.includes('face pull')) {
    return 'Cable';
  }
  if (lower.includes('barbell') || lower.includes('squat') || lower.includes('deadlift') || lower.includes('rdl')) {
    return 'Barbell';
  }
  if (lower.includes('makine') || lower.includes('pec deck') || lower.includes('leg press') || lower.includes('leg curl')) {
    return 'Makine';
  }
  if (lower.includes('pull-up') || lower.includes('barfiks') || lower.includes('dips')) {
    return 'Vücut Ağırlığı';
  }
  return 'Genel';
}

export function inferWeightMode(equipment: string): WeightUnitMode {
  const lower = equipment.toLowerCase();
  if (lower.includes('dambıl') || lower.includes('dumbbell')) return 'per_hand';
  if (lower.includes('vücut')) return 'bodyweight_plus';
  return 'total';
}

export const SET_TYPE_META: Record<
  SetType,
  { code: string; label: string; badgeClass: string }
> = {
  normal: {
    code: 'N',
    label: 'Normal Set',
    badgeClass: 'bg-zinc-800 text-zinc-200 border-zinc-700',
  },
  warmup: {
    code: 'I',
    label: 'Isınma Seti (Grafiğe dahil değil)',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  drop: {
    code: 'D',
    label: 'Drop Set',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  failure: {
    code: 'F',
    label: 'Tükeniş (Failure)',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
};

const SET_TYPE_CYCLE: SetType[] = ['normal', 'warmup', 'drop', 'failure'];

export function nextSetType(current?: SetType): SetType {
  const norm = normalizeSetType(current);
  const idx = SET_TYPE_CYCLE.indexOf(norm);
  return SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
}
