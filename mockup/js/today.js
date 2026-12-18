const weightSheet = $("#weight-sheet");
const weightForm = $("#weight-form");

function renderToday() {
  const date = dateFor(day);
  const context = dayDetails.get(day);
  $("#day-context").textContent = [context?.tags.join(" · "),context?.note].filter(Boolean).join("\n") || "未添加";
  $("#date").dateTime = dateKey(date);
  $("#date").textContent = dateLabel(date) + " · 周" + weekdays[date.getUTCDay()];
  $("#today-title").textContent = ({0:"今天","-1":"昨天","-2":"前天"})[day] ?? "每日记录";
  $("#next").disabled = day === today;
  const entries = entriesFor(day);
  $("#history-actions").hidden = day === today;
  $('[data-action="copy-day"]').disabled = !entries.length;
  const totals = daily(entries);
  const eaten = Math.round(totals[0]);
  const target = targetFor(day);
  const percent = Math.round(eaten / target * 100);
  $('[data-testid="kcal-remaining"]').textContent = num(target - eaten);
  $('[data-testid="kcal-eaten"]').textContent = num(eaten);
  $('[data-testid="kcal-target"]').textContent = num(target);
  $("#ring").style.setProperty("--used", Math.min(percent,100) + "%");
  $("#percent").textContent = percent + "%";
  $("#entry-count").textContent = entries.length + " 项记录";
  const proteinGoal = selectedTier === "muscle" && day === today ? Math.round(metrics.weight * 1.6) : 90;
  for (const [name,index,goal] of [["protein",1,proteinGoal],["carbs",3,225],["fat",2,60]]) {
    const progress = $('[data-macro="' + name + '"]');
    progress.max = goal;
    progress.value = totals[index];
    $("#" + name).textContent = num(totals[index]) + " / " + goal + " g";
  }
  $("#meals").innerHTML = Object.entries(mealInfo).map(([key,info]) => renderMeal(key,info)).join("");
  $('[data-testid="weight-today"]').textContent = weightText(weights.get(day));
  $('[data-action="log-weight"]').textContent = "记录体重";
}

function renderMeal(key,[name,icon]) {
  const entries = entriesFor(day).map((entry,index) => ({...entry,index})).filter(entry => entry.meal === key);
  const rows = entries.map(({food,grams,index,portion = num(grams,1) + " 克"}) => `<button type="button" class="entry" data-entry="${index}">
    <span><b>${escapeText(food.name)}</b><small class="qty">${portion}</small></span>${badge(food)}
    <span>${num(calculate(food,grams)[0])} 千卡</span></button>`).join("");
  return `<section class="meal" data-meal="${key}"><div class="meal-head">
    <span class="glyph" aria-hidden="true">${icon}</span><h3>${name}</h3>
    <span class="fine">${num(daily(entries)[0])} 千卡</span>
    ${day !== today && entries.length ? `<button class="copy-meal" type="button" data-action="copy-meal" aria-label="复制这一餐：${name}">复制这一餐</button>` : ""}
    <button class="plus" type="button" data-action="add-food" aria-label="添加${name}">＋</button>
    </div><div class="rows">${rows}</div></section>`;
}


function selectDay(offset) {
  day = offset;
  renderToday();
  showScreen("today");
}

function copyToToday(key) {
  if (day === today) return;
  const entries = entriesFor(day).filter(entry => !key || entry.meal === key);
  if (!entries.length) return;
  log.get(today).push(...entries.map(entry => ({...entry})));
  selectDay(today);
  announce("已复制 " + entries.length + " 项记录到今天" + (key ? mealInfo[key][0] : ""));
}

$("#previous").addEventListener("click",() => { day--; renderToday(); });
$("#next").addEventListener("click",() => { day++; renderToday(); if (day === today) $("#previous").focus(); });

$('[data-action="copy-day"]').addEventListener("click",() => copyToToday());
const tagSheet = $("#tags-sheet");

$("#tag-options").innerHTML = tags.map(tag => `<button class="chip" type="button" data-tag="${tag}">${tag}</button>`).join("");

$('[data-action="edit-day-tags"]').addEventListener("click",() => {
  const context = dayDetails.get(day);
  for (const button of $$("[data-tag]")) button.setAttribute("aria-pressed",String(context?.tags.includes(button.dataset.tag) ?? false));
  $("#day-note").value = context?.note ?? "";
  tagSheet.showModal();
});
$("#tag-options").addEventListener("click",event => {
  const button = event.target.closest("[data-tag]");
  if (button) button.setAttribute("aria-pressed",String(button.getAttribute("aria-pressed") !== "true"));
});
$("#tags-form").addEventListener("submit",event => {
  event.preventDefault();
  const selectedTags = $$('[data-tag][aria-pressed="true"]').map(button => button.dataset.tag);
  const note = $("#day-note").value.slice(0,200).trim();
  if (selectedTags.length || note) dayDetails.set(day,{tags:selectedTags,note});
  else dayDetails.delete(day);
  renderToday();
  tagSheet.close();
  announce("已保存标签与备注");
});

$('[data-action="log-weight"]').addEventListener("click",() => {
  $("#weight-date").textContent = dateLabel(dateFor(day));
  weightForm.elements.weight.value = weights.get(day) ?? "";
  weightSheet.showModal();
});
weightForm.addEventListener("submit",event => {
  event.preventDefault();
  weights.set(day,weightForm.elements.weight.valueAsNumber);
  refreshTargets();
  renderToday();
  weightSheet.close();
  announce("已保存 " + dateLabel(dateFor(day)) + " 的体重");
});

$("#meals").addEventListener("click",event => {
  const add = event.target.closest('[data-action="add-food"]');
  const copy = event.target.closest('[data-action="copy-meal"]');
  const entry = event.target.closest("[data-entry]");
  if (add) openAdd(add.closest("[data-meal]").dataset.meal);
  if (copy) copyToToday(copy.closest("[data-meal]").dataset.meal);
  if (entry) {
    const {food,grams,portion} = entriesFor(day)[entry.dataset.entry];
    openSheet(food,grams,"detail",entry,portion);
  }
});
