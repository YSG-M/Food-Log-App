import { request } from './api';
import type { Day, Entry, Meal } from './types';

export interface NewEntry {
  date: string;
  meal: Meal;
  foodId: string;
  g: number;
}

const entryPath = (id: string) => '/log/entries/' + encodeURIComponent(id);

export const getDay = (date: string) => request<Day>('GET', '/log/days/' + encodeURIComponent(date));
export const addEntry = (input: NewEntry) => request<Entry>('POST', '/log/entries', input);
export const updateEntry = (id: string, patch: { meal?: Meal; g?: number }) =>
  request<Entry>('PATCH', entryPath(id), patch);
export const deleteEntry = (id: string) => request<void>('DELETE', entryPath(id));
export const restoreEntry = (id: string) => request<Entry>('POST', entryPath(id) + '/restore');
