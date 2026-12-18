let statusTimer;

function showScreen(screen) {
  if (screen !== "add") cancelOnlineSearch();
  if (screen !== "today") $("#status").textContent = "";
  for (const section of $$("[data-screen]")) section.hidden = section.dataset.screen !== screen;
  for (const button of $$("[data-nav]")) {
    const active = screen === "recipe" ? recipeOrigin : screen;
    if (button.dataset.nav === active) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }
  if (screen === "add") renderResults();
  if (screen === "calendar") renderCalendar();
  if (screen === "trends") renderTrends();
  window.scrollTo(0,0);
  $("h1", $('[data-screen="' + screen + '"]')).focus({preventScroll:true});
}

function announce(message) {
  $("#status").textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { $("#status").textContent = ""; },3000);
}

for (const button of $$("[data-nav]")) button.addEventListener("click",() => {
  const screen = button.dataset.nav;
  if (screen === "add") openAdd();
  else if (screen === "today") selectDay(today);
  else if (screen === "me") openMe();
  else showScreen(screen);
});
renderToday();
