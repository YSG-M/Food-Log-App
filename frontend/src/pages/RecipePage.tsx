import { ArrowLeft } from 'lucide-react';
import { useCallback } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { LoadError } from '../components/layout';
import { useRead } from '../components/useRead';
import { getFood } from '../lib/foods';
import { getRecipe } from '../lib/recipes';
import { RecipeForm } from './RecipeForm';

export function RecipePage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const date = params.get('date');
  const meal = params.get('meal');
  const fromAdd = !id && !!date && !!meal;
  const addParams = new URLSearchParams(fromAdd ? { date, meal } : {});
  const back = fromAdd ? '/add?' + addParams : '/me';
  const title = id ? '编辑菜谱' : '新建菜谱';

  return (
    <section data-screen="recipe">
      <div className="recipe-page-heading">
        <Link className="icon-button" to={back} replace aria-label={fromAdd ? '返回添加食物' : '返回我的'}>
          <ArrowLeft size={20} />
        </Link>
        <h1>{title}</h1>
      </div>
      {id ? (
        <SavedRecipeForm key={id} id={id} onSaved={() => void navigate(back, { replace: true })} />
      ) : (
        <RecipeForm
          initialName={fromAdd ? (params.get('name') ?? '').slice(0, 60) : ''}
          onSaved={(savedId) => {
            if (fromAdd) addParams.set('recipe', savedId);
            void navigate(fromAdd ? '/add?' + addParams : back, { replace: true });
          }}
        />
      )}
    </section>
  );
}

async function readRecipe(id: string) {
  const recipe = await getRecipe(id);
  const ingredients = await Promise.all(
    recipe.ingredients.map(async ({ foodId, g }) => ({
      food: await getFood(foodId, true),
      amount: String(g),
    })),
  );
  return { recipe, ingredients };
}

function SavedRecipeForm({ id, onSaved }: { id: string; onSaved: () => void }) {
  const read = useCallback(() => readRecipe(id), [id]);
  const result = useRead(read);
  if (result.error) return <LoadError message={result.error} retry={result.reload} />;
  if (!result.data)
    return (
      <p className="ui-state ui-loading" role="status">
        正在读取菜谱…
      </p>
    );
  return <RecipeForm initialName={result.data.recipe.name} {...result.data} onSaved={onSaved} />;
}
