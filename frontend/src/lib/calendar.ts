import { request } from './api';
import type { CalendarMonth, DayNote, DayTag, DayStatus, Trends } from './types';

/** Tags with their emoji markers (decision D05). Order = display order. */
export const TAGS: ReadonlyArray<{ id: DayTag; name: string; emoji: string }> = [
  { id: 'party', name: '聚餐', emoji: '🍽️' },
  { id: 'sick', name: '生病', emoji: '🤒' },
  { id: 'travel', name: '旅行', emoji: '✈️' },
  { id: 'workout', name: '运动日', emoji: '🏃' },
  { id: 'period', name: '生理期', emoji: '🌸' },
];
export const WEIGHT_EMOJI = '⚖️';
export const NOTE_MAX = 200;
export const MAX_MARKERS = 2;

export const STATUS_LABEL: Record<DayStatus, string> = {
  unlogged: '未记录',
  under: '未达标',
  on: '达标',
  over: '超标',
};

/** Markers for a calendar cell: weight first, then tags; at most two, then "+N". */
export function dayMarkers(hasWeight: boolean, tags: readonly DayTag[]): { shown: string[]; more: number } {
  const all = [
    ...(hasWeight ? [WEIGHT_EMOJI] : []),
    ...TAGS.filter((t) => tags.includes(t.id)).map((t) => t.emoji),
  ];
  return { shown: all.slice(0, MAX_MARKERS), more: Math.max(0, all.length - MAX_MARKERS) };
}

export const getMonth = (month: string) =>
  request<CalendarMonth>('GET', '/calendar/' + encodeURIComponent(month));
export const saveDayNote = (date: string, note: DayNote) =>
  request<DayNote>('PUT', '/days/' + encodeURIComponent(date) + '/note', note);

export function getTrends(days: 7 | 30 | 90, tag?: DayTag) {
  const params = new URLSearchParams({ days: String(days) });
  if (tag) params.set('tag', tag);
  return request<Trends>('GET', '/trends?' + params.toString());
}

/** "2026-12" for a date string; and month arithmetic for the calendar header. */
export const monthOf = (date: string) => date.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
