import { BookOpen, ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { LoadError } from '../components/layout';
import { energy } from '../components/nutrition';
import { useRead } from '../components/useRead';
import { listRecipes } from '../lib/recipes';
import type { Recipe } from '../lib/types';

export function RecipeLibrary({ query = '', onSelect }: { query?: string; onSelect?: (id: string) => void }) {
  const recipes = useRead(listRecipes);
  const name = query.trim().toLocaleLowerCase();
  const visible = recipes.data?.filter((recipe) => recipe.name.toLocaleLowerCase().includes(name));
  return (
    <section className="recipe-library" aria-label="我的菜谱">
      {!onSelect && (
        <div className="recipe-section-head">
          <h2 className="with-icon">
            <BookOpen size={19} /> 我的菜谱
          </h2>
          <Link className="ui-button" to="/recipes/new" data-action="new-recipe">
            <Plus size={17} /> 新建菜谱
          </Link>
        </div>
      )}
      {recipes.error && <LoadError message={recipes.error} retry={recipes.reload} />}
      {!recipes.data && !recipes.error && (
        <p className="ui-state ui-loading" role="status">
          正在读取菜谱…
        </p>
      )}
      {visible?.length === 0 && (
        <p className="ui-state" role="status">
          {name ? '没有找到匹配的菜谱' : '还没有菜谱'}
        </p>
      )}
      {!!visible?.length && (
        <ul className="ui-list food-results">
          {visible.map((recipe) => (
            <li key={recipe.id}>
              {onSelect ? (
                <button
                  className="ui-row result-row"
                  type="button"
                  data-food-id={recipe.id}
                  onClick={() => onSelect(recipe.id)}
                >
                  <RecipeRow recipe={recipe} />
                </button>
              ) : (
                <Link className="ui-row result-row" to={'/recipes/' + encodeURIComponent(recipe.id)}>
                  <RecipeRow recipe={recipe} />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecipeRow({ recipe }: { recipe: Recipe }) {
  return (
    <>
      <span className="row-copy">
        <strong>{recipe.name}</strong>
        <small>
          {recipe.servings} 人份 · 每份 {energy(recipe.perServing.kcal)}
        </small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </>
  );
}
