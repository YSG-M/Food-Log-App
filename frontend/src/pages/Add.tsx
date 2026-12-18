import { Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { FoodRow } from '../components/FoodRow';
import { OnlineFoodResults } from '../components/OnlineFoodResults';
import { LoadError } from '../components/layout';
import { useRead } from '../components/useRead';
import { startingAmount, type StartingAmount } from '../lib/amounts';
import { formatDateLabel } from '../lib/dates';
import { getFood, MAX_QUERY_LENGTH, searchFoods } from '../lib/foods';
import { defaultMealForTime, MEALS, mealName } from '../lib/meals';
import type { Food, ParsedQuery, SearchFilter } from '../lib/types';
import { AmountSheet } from './AmountSheet';
import { ManualFood } from './ManualFood';
import { RecipeLibrary } from './RecipeLibrary';

type AddFilter = SearchFilter | 'recipes';
const filters: { id: AddFilter; label: string; hook: string }[] = [
  { id: 'recent', label: '最近', hook: 'recent' },
  { id: 'favourite', label: '收藏', hook: 'favorite' },
  { id: 'all', label: '全部', hook: 'all' },
  { id: 'recipes', label: '我的菜谱', hook: 'recipes' },
];

export function Add({
  date,
  mealParam,
  foodId,
  recipeId,
  onDone,
}: {
  date: string;
  mealParam: string | null;
  foodId?: string | null;
  recipeId: string | null;
  onDone: () => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AddFilter>(recipeId ? 'recipes' : 'recent');
  const [selected, setSelected] = useState<StartingAmount & { food: Food; parsed?: ParsedQuery['amount'] }>();
  const [pickedRecipeId, pickRecipe] = useState(foodId ?? recipeId);
  const [manual, setManual] = useState<ParsedQuery>();
  const [favouriteChanged, setFavouriteChanged] = useState(false);
  const [meal] = useState(() => MEALS.find(({ id }) => id === mealParam)?.id ?? defaultMealForTime());
  const read = useCallback(
    () => (filter === 'recipes' ? Promise.resolve(null) : searchFoods(query, filter)),
    [query, filter],
  );
  const results = useRead(read, query ? 300 : 0);
  const readPicked = useCallback(
    () => (pickedRecipeId ? getFood(pickedRecipeId) : Promise.resolve(null)),
    [pickedRecipeId],
  );
  const picked = useRead(readPicked);
  const selection = selected ?? (picked.data && { food: picked.data, ...startingAmount(picked.data, null) });

  function closeAmount() {
    setSelected(undefined);
    pickRecipe(null);
    if (favouriteChanged) results.reload();
    setFavouriteChanged(false);
  }

  return (
    <section data-screen="add">
      <h1>添加食物</h1>
      <p className="fine add-context">
        <time dateTime={date}>{formatDateLabel(date)}</time> · {mealName(meal)}
      </p>
      <div className="ui-search">
        <label className="ui-sr-only" htmlFor="food-search">
          搜索食物
        </label>
        <Search className="ui-search-icon" size={18} />
        <input
          className="ui-input"
          id="food-search"
          data-testid="food-search"
          type="search"
          autoComplete="off"
          placeholder="搜索食物，如「话梅30克」"
          maxLength={MAX_QUERY_LENGTH}
          value={query}
          onChange={(event) => {
            const next = event.target.value;
            if (filter !== 'recipes') {
              if (query.trim() && !next.trim()) setFilter('recent');
              if (!query.trim() && next.trim()) setFilter('all');
            }
            setQuery(next);
          }}
        />
      </div>
      <div className="filter-bar" role="group" aria-label="筛选食物">
        {filters.map(({ id, label, hook }) => (
          <button
            className="ui-chip"
            type="button"
            key={id}
            data-filter={hook}
            aria-pressed={id === filter}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {picked.error && <LoadError message={picked.error} retry={picked.reload} />}
      {pickedRecipeId && picked.data === undefined && !picked.error && (
        <p className="ui-state ui-loading" role="status">
          正在读取份量…
        </p>
      )}
      {filter === 'recipes' && (
        <RecipeLibrary
          query={query}
          onSelect={(id) => {
            setSelected(undefined);
            pickRecipe(id);
          }}
        />
      )}
      {filter !== 'recipes' && results.error && <LoadError message={results.error} retry={results.reload} />}
      {filter !== 'recipes' && !results.data && !results.error && (
        <p className="ui-state ui-loading" role="status">
          正在搜索食物…
        </p>
      )}
      {filter !== 'recipes' && results.data && (
        <FoodResults
          items={results.data.items}
          query={results.data.query}
          filter={filter}
          onSelect={(food) => {
            const parsed = results.data?.query.amount ?? null;
            pickRecipe(null);
            setSelected({ food, parsed, ...startingAmount(food, parsed) });
          }}
          onManual={setManual}
          newRecipeLink={'/recipes/new?' + new URLSearchParams({ meal, date, name: results.data.query.name })}
          showAll={() => setFilter('all')}
        />
      )}
      {manual && (
        <ManualFood
          query={manual}
          onClose={() => setManual(undefined)}
          onCreated={(food, g) => {
            setManual(undefined);
            setFavouriteChanged(true);
            setSelected({ food, amount: String(g) });
          }}
        />
      )}
      {selection && (
        <AmountSheet
          key={selection.food.id}
          {...selection}
          date={date}
          initialMeal={meal}
          onClose={closeAmount}
          onDone={onDone}
          onFavourite={() => setFavouriteChanged(true)}
        />
      )}
    </section>
  );
}

function FoodResults({
  items,
  query,
  filter,
  onSelect,
  onManual,
  newRecipeLink,
  showAll,
}: {
  items: Food[];
  query: ParsedQuery;
  filter: SearchFilter;
  onSelect: (food: Food) => void;
  onManual: (query: ParsedQuery) => void;
  newRecipeLink: string;
  showAll: () => void;
}) {
  if (items.length) {
    return (
      <>
        {filter === 'all' && query.name && (
          <button
            type="button"
            className="ui-button"
            data-action="manual-entry"
            onClick={() => onManual(query)}
          >
            手动输入
          </button>
        )}
        <ul className="ui-list food-results" data-search-state="local" aria-label="食物搜索结果">
          {items.map((food) => (
            <FoodRow key={food.id} food={food} onSelect={onSelect} />
          ))}
        </ul>
      </>
    );
  }
  if (query.name && filter === 'all') {
    return (
      <OnlineFoodResults
        key={query.name}
        name={query.name}
        onSelect={onSelect}
        actions={
          <div className="recipe-actions">
            <button
              type="button"
              className="ui-button"
              data-action="manual-entry"
              onClick={() => onManual(query)}
            >
              手动输入
            </button>
            <Link className="ui-button" data-action="new-recipe" to={newRecipeLink}>
              新建菜谱
            </Link>
          </div>
        }
      />
    );
  }

  const emptyMessage = query.name
    ? '这个筛选下没有结果'
    : filter === 'favourite'
      ? '还没有收藏的食物'
      : '还没有最近记录';
  return (
    <div className="ui-state empty-results" data-search-state="local">
      <strong role="status">{filter === 'all' ? '输入食物名称开始搜索' : emptyMessage}</strong>
      {filter !== 'all' && (
        <button type="button" className="ui-button" onClick={showAll}>
          查看全部
        </button>
      )}
    </div>
  );
}
