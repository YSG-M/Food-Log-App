// Day status vs calorie target: within ±10 % counts as on target (ARCHITECTURE.md §6b).
const statusLabel = {unlogged:"未记录",over:"超标",on:"达标",under:"未达标"};
function targetStatus(kcal,target) {
  if (kcal > target * 1.1) return "over";
  if (kcal < target * 0.9) return "under";
  return "on";
}
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const sources = {mine:"我的", cn:"中国成分表", sg_hpb:"新加坡HPB", tw:"台湾", usda:"USDA", off:"条码", estimate:"估算"};
const nutrients = ["热量", "蛋白质", "脂肪", "碳水", "膳食纤维", "糖", "钠"];
const units = ["千卡", "克", "克", "克", "克", "克", "毫克"];
// Mock nutrients are per listed portion in this fixture.
const fixtures = [
  ["rice","米饭","🍚","cn","1 碗",150,[174,4,1,38,1,0,2]],
  ["tomato-egg","番茄炒蛋","🍅","mine","1 份",155,[135,7,10,5,1.2,3.2,105]],
  ["greens","清炒菜心","🥬","mine","1 份",100,[64,2,4,5,2,1,140]],
  ["pork","红烧肉","🍲","tw","1 份",100,[306,14,26,4,0,3,412]],
  ["soy","豆浆","🥛","cn","1 杯",250,[92,8,4,6,1,2,45]],
  ["chicken-rice","海南鸡饭","🍗","sg_hpb","1 盘",320,[607,28,24,73,2,4,760]],
  ["laksa","叻沙 laksa","🍜","sg_hpb","1 碗",380,[589,20,28,57,3,7,950]],
  ["fried-kway-teow","炒粿条","🍜","sg_hpb","1 盘",340,[744,null,null,null,null,null,null]],
  ["fish-noodles","鱼片米粉汤","🍜","sg_hpb","1 碗",460,[362,null,null,null,null,null,null]],
  ["nasi-lemak","椰浆饭","🍚","sg_hpb","1 盘",330,[644,null,null,null,null,null,null]],
  ["kopi","Kopi C","☕","sg_hpb","1 杯",200,[120,3,3,17,0,15,43]],
  ["plum","话梅","🍑","estimate","1 小份",30,[66,0.4,0.1,16,null,12,null]],
  ["apple","苹果","🍎","usda","1 个",150,[78,0.4,0.3,21,3.6,15.6,2]],
  ["crackers","苏打饼干","🍘","off","1 包",25,[110,2,4,17,0.6,1,190]]
];
const foods = Object.fromEntries(fixtures.map(([id,name,icon,source,portion,grams,values]) => [
  id,{id,name,icon,source,portion,grams,values,
    kind:source === "sg_hpb" ? "dish" : source === "off" ? "packaged" : "ingredient"}
]));
const pantry = [
  ["tomato","番茄","🍅","cn",100,[18,0.9,0.2,3.9,1.2,2.6,5]],
  ["egg","鸡蛋","🥚","cn",50,[72,6.3,4.8,0.4,0,0.2,71],"个"],
  ["oil","食用油","🫙","cn",100,[900,0,100,0,0,0,0]],
  ["sugar","糖","🫙","tw",100,[400,0,0,100,0,100,0]],
  ["raw-pork","猪肉","🥩","cn",100,[143,21,6,0,0,0,57]],
  ["pepper","青椒","🫑","cn",100,[22,1,0.2,5,2,2.4,3]],
  ["garlic","蒜","🧄","cn",100,[149,6.4,0.5,33,2.1,1,17]],
  ["soy-sauce","生抽","🫙","tw",100,[53,8,0,5,0,0.4,5500]]
];
for (const [id,name,icon,source,grams,values,unit] of pantry) {
  foods[id] = {id,name,icon,source,grams,values,kind:"ingredient",portion:unit ? "1 " + unit : "100 克",unit};
}

const recipes = new Map();
const savedOnlineFoods = new Set();
let meal;

const mealInfo = {
  breakfast:["早餐","☀️"], lunch:["午餐","🍱"], dinner:["晚餐","🌙"], extra:["加餐","🍎"], snack_drink:["零食饮料","🥤"]
};

const recent = ["rice","tomato-egg","chicken-rice","soy","plum"];
const favorites = ["rice","tomato-egg","laksa","kopi"];
const today = 0;
let day = today;
const demoDate = 17;
const dateFor = offset => new Date(Date.UTC(2026,11,demoDate + offset));
const dateKey = date => date.toISOString().slice(0,10);
const weekdays = ["日","一","二","三","四","五","六"];
const dateLabel = date => (date.getUTCMonth() + 1) + "月" + date.getUTCDate() + "日";
const tags = ["聚餐","生病","旅行","运动日","生理期"];
const dayDetails = new Map([
  [-15,{tags:["运动日"],note:"晚饭后散步。"}],
  [-10,{tags:["旅行"],note:"午餐在外面吃。"}],
  [-5,{tags:["聚餐"],note:"和朋友一起吃晚饭。"}],
  [-3,{tags:["运动日"],note:"下班后走了 40 分钟。"}]
]);

const log = new Map([
  [-16,[["breakfast","soy"],["breakfast","apple"],["lunch","nasi-lemak"],["dinner","rice"],["dinner","pork",180],["dinner","greens"]]],
  [-15,[["breakfast","soy"],["lunch","chicken-rice"],["dinner","fish-noodles"],["extra","apple"]]],
  [-13,[["breakfast","kopi"],["lunch","fried-kway-teow"],["dinner","rice"],["dinner","pork",130],["dinner","greens"]]],
  [-11,[["breakfast","soy"],["lunch","nasi-lemak"],["dinner","laksa"],["extra","apple"]]],
  [-10,[["breakfast","kopi"],["lunch","fried-kway-teow"],["dinner","fish-noodles"],["snack_drink","crackers"]]],
  [-8,[["breakfast","soy"],["lunch","chicken-rice"],["dinner","rice"],["dinner","pork",220],["snack_drink","crackers"]]],
  [-6,[["breakfast","soy"],["lunch","chicken-rice"],["dinner","laksa"],["extra","apple"]]],
  [-5,[["breakfast","kopi"],["lunch","chicken-rice"],["dinner","laksa"],["dinner","pork",210]]],
  [-4,[["breakfast","soy"],["lunch","laksa"],["dinner","pork"],["dinner","rice"],["dinner","greens"]]],
  [-3,[["breakfast","soy"],["lunch","chicken-rice"],["dinner","pork"],["dinner","rice"],["snack_drink","kopi"]]],
  [-1,[["breakfast","kopi",200],["lunch","chicken-rice",320],["dinner","rice",150],["dinner","greens",100]]],
  [today,[["breakfast","soy",250],["breakfast","apple",150],["lunch","chicken-rice",320],["lunch","tomato-egg",155]]]
].map(([offset,entries]) => [offset,entries.map(([meal,id,grams = foods[id].grams]) => ({meal,food:foods[id],grams}))]));
const entriesFor = offset => log.get(offset) ?? [];

const num = (value, digits = 0) => value.toLocaleString("zh-SG", {maximumFractionDigits:digits});
const calculate = (food, grams) => food.values.map(value => value === null ? null : value * grams / food.grams);
const daily = entries => nutrients.map((_,index) => entries.reduce((sum,entry) => sum + (calculate(entry.food,entry.grams)[index] ?? 0),0));
const badge = food => '<span class="ui-badge source" data-source="' + food.source + '">' + (food.sourceLabel ?? sources[food.source]) + '</span>';
const row = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
const measured = (value, index) => value === null ? "未知" : num(value,index > 0 && index < 6 ? 1 : 0) + " " + units[index];
const escapeText = value => value.replace(/[&<>]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;"})[char]);

const profile = {height:172, sex:"male", birthYear:1990, activity:1.375};
const weights = new Map([
  [-89,73.8],[-81,73.4],[-74,73],[-67,72.9],[-60,72.6],[-53,72.5],[-46,72.1],[-39,71.8],
  [-33,71.7],[-30,71.5],[-27,71.7],[-24,71.2],[-21,71.4],[-18,71.1],[-15,70.6],
  [-13,70.9],[-11,70.7],[-9,70.2],[-8,70.3],[-7,70.1],[-6,70.8],[-5,70.6],[-4,70.5],
  [-3,70.3],[-2,70.3],[-1,70.1],[today,70.2]
]);
const tierDefinitions = [
  ["lose_0_5","减重 0.5 公斤/周",-550],["lose_1","减重 1 公斤/周",-1100],
  ["maintain","维持",0],["gain","增重",500],["muscle","增肌",250]
];

let selectedTier = "lose_0_5";
const weekStart = today - (dateFor(today).getUTCDay() + 6) % 7;
let lastCalculation = weekStart;

function averageWeight(end) {
  const samples = Array.from({length:7},(_,index) => weights.get(end - index)).filter(Number.isFinite);
  return samples.length ? samples.reduce((sum,value) => sum + value,0) / samples.length : null;
}

function bodyMetrics(end) {
  const weight = averageWeight(end);
  const age = dateFor(end).getUTCFullYear() - profile.birthYear;
  const bmi = weight / (profile.height / 100) ** 2;
  const bmr = 10 * weight + 6.25 * profile.height - 5 * age + (profile.sex === "male" ? 5 : -161);
  const tdee = bmr * profile.activity;
  const bmiLabel = bmi < 18.5 ? "偏低" : bmi < 23 ? "正常" : bmi < 27.5 ? "偏高" : "肥胖";
  return {weight,bmi,bmiLabel,bmr,tdee};
}

function calorieTiers(metrics) {
  // Illustrative floors for the mockup. The architecture leaves these values open.
  const floor = Math.max(metrics.bmr, profile.sex === "male" ? 1500 : 1200);
  return Object.fromEntries(tierDefinitions.map(([key,,adjustment]) => {
    const suggested = metrics.tdee + adjustment;
    return [key,{kcal:Math.round(Math.max(suggested,floor)),clamped:suggested < floor}];
  }));
}

const previousTiers = calorieTiers(bodyMetrics(weekStart - 7));
let metrics, currentTiers;
function refreshTargets() {
  metrics = bodyMetrics(today);
  currentTiers = calorieTiers(metrics);
}
refreshTargets();
const targetFor = offset => (offset < weekStart ? previousTiers : currentTiers)[selectedTier].kcal;
const weightText = value => Number.isFinite(value) ? num(value,1) + " 公斤" : "未记录";

const offsetsFrom = (start,length) => Array.from({length},(_,index) => start + index);
const loggedDays = offsets => offsets.filter(offset => entriesFor(offset).length);
const average = values => values.length ? values.reduce((sum,value) => sum + value,0) / values.length : null;
const caloriesFor = offset => daily(entriesFor(offset))[0];
const averageCalories = offsets => average(loggedDays(offsets).map(caloriesFor));
const averageText = value => value === null ? "—" : num(value) + " 千卡";
