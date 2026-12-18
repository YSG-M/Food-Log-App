import { request } from './api';

export interface Settings {
  kcalTarget: number;
}

export const KCAL_TARGET_MIN = 800;
export const KCAL_TARGET_MAX = 6000;

export const getSettings = () => request<Settings>('GET', '/settings');
export const saveSettings = (s: Settings) => request<Settings>('PUT', '/settings', s);
