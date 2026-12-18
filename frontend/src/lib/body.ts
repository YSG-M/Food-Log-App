import { request } from './api';
import type { Activity, Body, Profile, Sex, Tier, WeightPoint } from './types';

export const ACTIVITIES: ReadonlyArray<{ id: Activity; name: string; hint: string }> = [
  { id: 'sedentary', name: '久坐', hint: '办公室工作，几乎不运动' },
  { id: 'light', name: '轻度活动', hint: '每周运动 1–3 次' },
  { id: 'moderate', name: '中度活动', hint: '每周运动 3–5 次' },
  { id: 'active', name: '高度活动', hint: '每周运动 6–7 次或体力工作' },
];

export const TIERS: ReadonlyArray<{ id: Tier; name: string }> = [
  { id: 'lose_0_5', name: '减重 0.5kg/周' },
  { id: 'lose_1', name: '减重 1kg/周' },
  { id: 'maintain', name: '维持' },
  { id: 'gain', name: '增重' },
  { id: 'muscle', name: '增肌' },
];

export const SEXES: ReadonlyArray<{ id: Sex; name: string }> = [
  { id: 'male', name: '男' },
  { id: 'female', name: '女' },
];

export const PROFILE_LIMITS = {
  heightMin: 100,
  heightMax: 250,
  birthYearMin: 1900,
  weightMin: 20,
  weightMax: 300,
};

export const getBody = () => request<Body>('GET', '/body');
export const saveProfile = (p: Profile) => request<Body>('PUT', '/profile', p);
export const recalcTargets = () => request<Body>('POST', '/body/recalc');
export const logWeight = (date: string, kg: number) =>
  request<WeightPoint>('PUT', '/weights/' + encodeURIComponent(date), { kg });
export const deleteWeight = (date: string) => request<void>('DELETE', '/weights/' + encodeURIComponent(date));

export type KgResult = { ok: true; kg: number } | { ok: false; message: string };

/** Body weight as typed: 20–300 kg, one decimal. */
export function validateKg(input: string | number): KgResult {
  const kg = typeof input === 'number' ? input : Number(String(input).trim());
  if (!Number.isFinite(kg) || kg < PROFILE_LIMITS.weightMin || kg > PROFILE_LIMITS.weightMax) {
    return { ok: false, message: '请输入 20–300 公斤' };
  }
  return { ok: true, kg: Math.round(kg * 10) / 10 };
}

/** Profile check before saving; the server validates again. Returns a Chinese message or null. */
export function validateProfile(p: Profile, currentYear: number): string | null {
  const L = PROFILE_LIMITS;
  if (p.heightCm !== null && !(p.heightCm >= L.heightMin && p.heightCm <= L.heightMax))
    return '身高请输入 100–250 厘米';
  if (
    p.birthYear !== null &&
    !(Number.isInteger(p.birthYear) && p.birthYear >= L.birthYearMin && p.birthYear <= currentYear - 10)
  ) {
    return `出生年份请输入 ${L.birthYearMin}–${currentYear - 10}`;
  }
  return null;
}
