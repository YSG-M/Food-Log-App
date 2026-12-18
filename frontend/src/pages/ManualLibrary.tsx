import { useState } from 'react';
import { Link } from 'react-router';
import { LoadError } from '../components/layout';
import { useRead } from '../components/useRead';
import { getManualFoods } from '../lib/foods';
import { previewNutrients } from '../lib/nutrition';
import { energy, grams } from '../components/nutrition';
import type { Food } from '../lib/types';
import { ManualFood } from './ManualFood';
export function ManualLibrary() {
  const { data, error, reload } = useRead(getManualFoods);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Food>();
  const items = data?.filter((food) => food.name.toLowerCase().includes(query.trim().toLowerCase()));
  function finishEdit() {
    setEditing(undefined);
    reload();
  }
  return (
    <section className="form-stack manual-food-library">
      <Link to="/me">← 我的</Link>
      <h1>我的食物</h1>
      <input
        type="search"
        className="ui-input"
        placeholder="搜索手动输入的食物"
        aria-label="搜索我的食物"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {error ? (
        <LoadError message={error} retry={reload} />
      ) : !items ? (
        <p>正在读取…</p>
      ) : !items.length ? (
        <p>{query ? '没有匹配的食物' : '通过手动输入保存的食物会显示在这里。'}</p>
      ) : (
        <ul className="ui-list">
          {items.map((food) => {
            const g = food.portions[0]?.g ?? 100;
            return (
              <li key={food.id} className="panel form-stack">
                <strong>{food.name}</strong>
                <span className="fine">
                  {food.portions.length ? '1份 · ' : ''}
                  {grams(g)} · {energy(previewNutrients(food.per100g, g).kcal)}
                </span>
                <div className="ui-cluster">
                  <button className="ui-button" onClick={() => setEditing(food)}>
                    编辑
                  </button>
                  <Link className="ui-button ui-button--primary" to={'/add?food=' + food.id}>
                    记一笔
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <ManualFood
          existing={editing}
          query={{ name: editing.name, amount: null }}
          onClose={() => setEditing(undefined)}
          onCreated={() => {
            setQuery('');
            finishEdit();
          }}
          onDeleted={finishEdit}
        />
      )}
    </section>
  );
}
