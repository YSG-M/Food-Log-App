let recipeId = 0, editingRecipe, recipeOrigin;
const builder = $('[data-testid="recipe-builder"]');
const recipeName = $("#recipe-name");

function recipeFood(id, recipe) {
  const portions = Object.entries(recipe.quantities).map(([key,amount]) => {
    const food = foods[key];
    return calculate(food,amount * (food.unit ? food.grams : 1));
  });
  const values = nutrients.map((_,index) => {
    const amounts = portions.map(values => values[index]);
    return amounts.some(value => value === null) ? null : amounts.reduce((sum,value) => sum + value,0);
  });
  return {id, name:recipe.name, icon:id === "tomato-egg" ? "🍅" : "🍲", source:"mine",
    grams:1, values, recipe, kind:"recipe"};
}

const seedRecipe = {name:"番茄炒蛋", quantities:{tomato:300,egg:3,oil:15,sugar:5}, servings:3, cookedWeight:420};
recipes.set("tomato-egg",seedRecipe);
// Existing meal entries retain their original fixture when the recipe changes.
foods["tomato-egg"] = recipeFood("tomato-egg",seedRecipe);


function recipeDraft() {
  return {
    name:recipeName.value.trim(),
    quantities:Object.fromEntries([...$("#ingredients").children].map(row => [
      row.dataset.ingredientId,$("input",row).valueAsNumber
    ])),
    servings:$("#servings").valueAsNumber,
    cookedWeight:$("#cooked-weight").valueAsNumber || null
  };
}

function validRecipe(draft) {
  return draft.name && Object.values(draft.quantities).some(value => value > 0) && builder.matches(":valid");
}

function renderRecipe() {
  const draft = recipeDraft();
  const hasIngredients = Object.keys(draft.quantities).length > 0;
  const ready = hasIngredients && !$("#ingredients input:invalid");
  const {values} = ready ? recipeFood(editingRecipe,draft) : {values:[]};
  $("#recipe-serving-info").textContent = servingContext(draft.servings,ready ? values[0] : null);
  $("#recipe-nutrients").innerHTML = row("项目","整盘 / 每份") + nutrients.map((label,index) =>
    row(label,!hasIngredients ? "—" : !ready ? "请填写有效分量" : measured(values[index],index) +
      " / " + (draft.servings > 0 ? measured(values[index] === null ? null : values[index]/draft.servings,index) : "请填写人数"))
  ).join("");
  $('[data-action="save-recipe"]').disabled = !validRecipe(draft);
}

function showRecipeList() {
  recipeOrigin = "me";
  builder.hidden = true;
  $("#recipe-library").hidden = false;
  $("#recipe-heading").textContent = "我的菜谱";
  $("#recipe-list").innerHTML = [...recipes].map(([id,recipe]) => `<button type="button" class="result" data-edit-recipe="${id}">
    <span class="glyph" aria-hidden="true">${foods[id].icon}</span><span class="description"><b>${escapeText(recipe.name)}</b>
    <small>${recipe.servings} 人份 · 每份 ${num(foods[id].values[0] / recipe.servings)} 千卡</small></span><span>编辑</span></button>`).join("");
  showScreen("recipe");
}

const ingredientSheet = $("#ingredient-sheet");
const ingredientSearch = $("#ingredient-search");

function renderIngredientResults() {
  const query = ingredientSearch.value.trim().toLowerCase();
  const choices = Object.values(foods).filter(food => (
    ["cn","tw","usda","sg_hpb","off"].includes(food.source) && food.kind !== "dish" &&
    food.name.toLowerCase().includes(query) && !$("#ingredients [data-ingredient-id='" + food.id + "']")
  ));
  $("#ingredient-results").innerHTML = choices.map(food => `<button type="button" class="result"
    data-ingredient-choice="${food.id}" data-food-kind="${food.kind}">
    <span><b>${escapeText(food.name)}</b><small>${measured(food.values[0],0)} / ${food.unit ? "个" : food.grams + " 克"}</small></span>
    ${badge(food)}</button>`).join("") || '<p class="ui-state" role="status">没有找到可添加的食材</p>';
}

function addIngredientRow(food,value) {
  const unit = food.unit || "克";
  $("#ingredients").insertAdjacentHTML("beforeend",`<div class="ingredient" data-ingredient-id="${food.id}">
    <label for="${food.id}">${escapeText(food.name)}${badge(food)}</label>
    <input id="${food.id}" type="number" value="${value}" min="0.1" max="${food.unit ? 60 : 3000}" step="any" required inputmode="decimal">
    <span class="fine">${unit}</span>
    <button type="button" class="chip" data-action="remove-ingredient" aria-label="移除${escapeText(food.name)}">×</button></div>`);
}

function openRecipe(origin, id) {
  recipeOrigin = origin;
  editingRecipe = id;
  const draft = recipes.get(id);
  recipeName.value = draft?.name ?? (origin === "add" ? queryParts().name.slice(0,40) : "");
  $("#servings").value = draft?.servings ?? 2;
  $("#cooked-weight").value = draft?.cookedWeight ?? "";
  $("#ingredients").replaceChildren();
  for (const [key,value] of Object.entries(draft?.quantities ?? {})) addIngredientRow(foods[key],value);
  $("#recipe-heading").textContent = id ? "编辑菜谱" : "新建菜谱";
  $("#recipe-library").hidden = true;
  builder.hidden = false;
  renderRecipe();
  showScreen("recipe");
}

function saveRecipe(event) {
  event.preventDefault();
  const draft = recipeDraft();
  if (!validRecipe(draft)) return;
  const id = editingRecipe ?? "recipe-" + ++recipeId;
  recipes.set(id,draft);
  foods[id] = recipeFood(id,draft);
  if (recipeOrigin === "me") {
    showRecipeList();
    return;
  }
  search.value = "";
  filter = "recipes";
  showScreen("add");
  $("[data-food-id='" + id + "']").focus();
}


$("#recipe-library").addEventListener("click",event => {
  if (event.target.closest('[data-action="new-recipe"]')) openRecipe("me");
  const button = event.target.closest("[data-edit-recipe]");
  if (button) openRecipe("me",button.dataset.editRecipe);
});
$("#recipe-back").addEventListener("click",() => {
  if (recipeOrigin === "add") showScreen("add");
  else if (!builder.hidden) showRecipeList();
  else showScreen("me");
});

$('[data-action="add-ingredient"]').addEventListener("click",() => {
  ingredientSearch.value = "";
  renderIngredientResults();
  ingredientSheet.showModal();
});
ingredientSearch.addEventListener("input",renderIngredientResults);
$("#ingredient-results").addEventListener("click",event => {
  const button = event.target.closest("[data-ingredient-choice]");
  if (!button) return;
  const food = foods[button.dataset.ingredientChoice];
  addIngredientRow(food,food.unit ? 1 : food.grams);
  renderRecipe();
  ingredientSheet.close();
  $("#" + food.id).focus();
});
$("#ingredients").addEventListener("click",event => {
  const remove = event.target.closest('[data-action="remove-ingredient"]');
  if (!remove) return;
  remove.closest("[data-ingredient-id]").remove();
  renderRecipe();
  $('[data-action="add-ingredient"]').focus();
});
builder.addEventListener("input",renderRecipe);
builder.addEventListener("submit",saveRecipe);
