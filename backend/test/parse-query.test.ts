import { describe, expect, it } from 'vitest';
import { parseQuery } from '../src/parse/query';

describe('parseQuery (criterion 3)', () => {
  it.each([
    ['话梅30克', { name: '话梅', amount: { qty: 30, unit: 'g' } }],
    ['米饭 1碗', { name: '米饭', amount: { qty: 1, unit: '碗' } }],
    ['1碗米饭', { name: '米饭', amount: { qty: 1, unit: '碗' } }],
    ['30g 话梅', { name: '话梅', amount: { qty: 30, unit: 'g' } }],
    ['豆浆250ml', { name: '豆浆', amount: { qty: 250, unit: 'ml' } }],
    ['米饭半碗', { name: '米饭', amount: { qty: 0.5, unit: '碗' } }],
    ['鸡蛋 2.5个', { name: '鸡蛋', amount: { qty: 2.5, unit: '个' } }],
  ])('%s', (text, expected) => expect(parseQuery(text)).toEqual(expected));

  it('returns plain text as a name without amount', () => {
    expect(parseQuery('  番茄炒蛋 ')).toEqual({ name: '番茄炒蛋', amount: null });
    expect(parseQuery('7-11 饭团')).toEqual({ name: '7-11 饭团', amount: null });
  });
});
