import { useRef, useState, type ReactNode } from 'react';
import { energy, SourceBadge } from './nutrition';
import { useOnlineLookup } from './useOnlineLookup';
import { errorMessage } from './useRead';
import type { Food, OnlineHit } from '../lib/types';

type SaveStatus = { hit: OnlineHit; error?: string };

export function OnlineFoodResults({
  name,
  onSelect,
  actions,
}: {
  name: string;
  onSelect: (food: Food) => void;
  actions: ReactNode;
}) {
  const { state, items, failed, error, pick } = useOnlineLookup(name, true);
  const list = useRef<HTMLUListElement>(null);
  const [save, setSave] = useState<SaveStatus>();
  const saving = !!save && !save.error;

  async function select(hit: OnlineHit) {
    if (saving) return;
    setSave({ hit });
    try {
      const food = await pick(hit);
      if (list.current) onSelect(food);
      setSave(undefined);
    } catch (reason) {
      setSave({ hit, error: errorMessage(reason) });
    }
  }

  const sourceNote = failed.map((source) => (source === 'usda' ? 'USDA' : 'Open Food Facts')).join('、');

  if (state === 'searching-online') {
    return (
      <p className="ui-state ui-loading" role="status" data-search-state={state}>
        本地没找到「{name}」，正在联网查找…
      </p>
    );
  }

  if (state !== 'online-results') {
    const title =
      state === 'failed'
        ? (error ?? '联网查找失败，请稍后再试')
        : state === 'none'
          ? '所有资料库都没找到「' + name + '」'
          : '没有找到「' + name + '」';
    return (
      <div
        className={state === 'failed' ? 'ui-state ui-state--error empty-results' : 'ui-state empty-results'}
        data-search-state={state === 'idle' ? 'empty' : state}
      >
        <div role="status">
          <strong>{title}</strong>
          {state === 'none' && <p>可以试试英文名，如 durian</p>}
          {state === 'none' && sourceNote && <p className="fine">{sourceNote} 暂时没响应</p>}
        </div>
        {actions}
      </div>
    );
  }

  return (
    <section className="online-results" data-search-state={state} aria-labelledby="online-results-title">
      <h2 id="online-results-title">联网查找结果</h2>
      {sourceNote && <p className="fine">{sourceNote} 暂时没响应</p>}
      <ul className="ui-list food-results" ref={list}>
        {items.map((hit) => (
          <OnlineRow key={hit.source + ':' + hit.ref} {...{ hit, save, saving, select }} />
        ))}
      </ul>
      <p className="fine">选中后会保存到我的食物</p>
      <p className="fine">数据来源：USDA FoodData Central（公共领域）· Open Food Facts（ODbL）</p>
      {actions}
    </section>
  );
}

function OnlineRow({
  hit,
  save,
  saving,
  select,
}: {
  hit: OnlineHit;
  save?: SaveStatus;
  saving: boolean;
  select: (hit: OnlineHit) => void;
}) {
  const status = save?.hit === hit ? save : undefined;
  return (
    <li>
      <button
        className="ui-row result-row"
        type="button"
        data-action="pick-online"
        disabled={saving}
        onClick={() => select(hit)}
      >
        <span className="row-copy">
          <strong>{hit.name}</strong>
          {hit.brand && <small>{hit.brand}</small>}
        </span>
        <span className="row-values">
          <strong>{energy(hit.per100g.kcal)} / 100 克</strong>
          <SourceBadge source={hit.source} />
        </span>
      </button>
      {status && (
        <p className={status.error ? 'online-row-status ui-notice' : 'online-row-status fine'} role="status">
          {status.error ?? '正在保存…'}
        </p>
      )}
    </li>
  );
}
