const state = {
  data: null,
  currentIssueId: null,
  selectedIngredientIds: [],
};

const els = {
  startScreen: document.getElementById("start-screen"),
  issueButtons: document.getElementById("issue-buttons"),
  catMaster: document.getElementById("cat-master"),
  riddleBox: document.getElementById("riddle-box"),
  shopTabs: document.getElementById("shop-tabs"),
  ingredients: document.getElementById("ingredients"),
  selectedDisplay: document.getElementById("selected-display"),
  submitBtn: document.getElementById("submit-btn"),
  feedback: document.getElementById("feedback"),
  overlay: document.getElementById("overlay"),
  foodResult: document.getElementById("food-result"),
  foodName: document.getElementById("food-name"),
  wisdomText: document.getElementById("wisdom-text"),
  retryBtn: document.getElementById("retry-btn"),
  restartBtn: document.getElementById("restart-btn"),
};

async function loadGameData() {
  const response = await fetch("./content/runtime-data.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`加载内容失败：${response.status}`);
  }
  return response.json();
}

function getIssueById(issueId) {
  return state.data.issues.find((issue) => issue.id === issueId);
}

function getShopById(shopId) {
  return state.data.shops.find((shop) => shop.id === shopId);
}

function getIngredientById(ingredientId) {
  return state.data.ingredients.find((ingredient) => ingredient.id === ingredientId);
}

function getHintById(hintId) {
  return state.data.halfSuccessHints.find((hint) => hint.id === hintId);
}

function getWisdomById(wisdomId) {
  return state.data.successWisdom.find((wisdom) => wisdom.id === wisdomId);
}

function countItems(items) {
  return items.reduce((counts, item) => {
    counts.set(item, (counts.get(item) || 0) + 1);
    return counts;
  }, new Map());
}

function recipeMatches(selection, recipe) {
  const selectedCounts = countItems(selection);
  const recipeCounts = countItems(recipe);

  for (const [ingredientId, needed] of recipeCounts) {
    if ((selectedCounts.get(ingredientId) || 0) < needed) {
      return false;
    }
  }
  return selection.length === recipe.length;
}

function countMatchedIngredients(selection, recipe) {
  const selectedCounts = countItems(selection);
  const recipeCounts = countItems(recipe);
  let total = 0;

  for (const [ingredientId, selected] of selectedCounts) {
    total += Math.min(selected, recipeCounts.get(ingredientId) || 0);
  }

  return total;
}

function updateSelectedTray() {
  if (!state.selectedIngredientIds.length) {
    els.selectedDisplay.textContent = "还没有选食材";
  } else {
    els.selectedDisplay.textContent = state.selectedIngredientIds.join(" + ");
  }

  els.submitBtn.disabled = state.selectedIngredientIds.length !== 2;
}

function animateCat() {
  els.catMaster.style.transform = "scale(1.12)";
  window.setTimeout(() => {
    els.catMaster.style.transform = "scale(1)";
  }, 160);
}

function resetSelection(message = "") {
  state.selectedIngredientIds = [];
  updateSelectedTray();
  renderIngredients();
  els.feedback.textContent = message;
}

function renderIssueButtons() {
  els.issueButtons.innerHTML = "";

  state.data.issues.forEach((issue) => {
    const button = document.createElement("button");
    button.className = "issue-btn";
    button.type = "button";
    button.textContent = issue.displayTitle;
    button.addEventListener("click", () => startGame(issue.id));
    els.issueButtons.appendChild(button);
  });
}

function renderShopDisplay() {
  els.shopTabs.innerHTML = "";
  const issue = getIssueById(state.currentIssueId);
  const shop = getShopById(issue.shopId);

  const card = document.createElement("div");
  card.className = "shop-card";
  const name = document.createElement("div");
  name.className = "shop-name";
  name.textContent = shop.name;
  const desc = document.createElement("div");
  desc.className = "shop-desc";
  desc.textContent = shop.description;
  const meta = document.createElement("div");
  meta.className = "shop-meta";
  meta.textContent = `店员：${shop.npc} / 门型：${shop.doorType}`;
  card.append(name, desc, meta);
  els.shopTabs.appendChild(card);
}

function renderIngredients() {
  els.ingredients.innerHTML = "";
  const issue = getIssueById(state.currentIssueId);
  if (!issue) return;

  issue.availableIngredientIds.forEach((ingredientId) => {
    const ingredient = getIngredientById(ingredientId);
    if (!ingredient) return;

    const selectedCount = state.selectedIngredientIds.filter((id) => id === ingredientId).length;
    const button = document.createElement("button");
    button.className = "ingredient";
    button.type = "button";
    const name = document.createElement("span");
    name.className = "ingredient-name";
    name.textContent = ingredient.name;
    const desc = document.createElement("span");
    desc.className = "ingredient-desc";
    desc.textContent = ingredient.description;
    button.append(name, desc);
    if (selectedCount) {
      const count = document.createElement("span");
      count.className = "ingredient-count";
      count.textContent = `已选 x${selectedCount}`;
      button.appendChild(count);
    }
    if (selectedCount) {
      button.classList.add("selected");
    }
    button.addEventListener("click", () => selectIngredient(ingredientId));
    els.ingredients.appendChild(button);
  });
}

function startGame(issueId) {
  const issue = getIssueById(issueId);
  state.currentIssueId = issueId;
  state.selectedIngredientIds = [];

  els.startScreen.style.display = "none";
  els.riddleBox.textContent = `当前心结：${issue.displayTitle}。请在 ${getShopById(issue.shopId).name} 选择两味食材献祭。`;
  els.feedback.textContent = "";

  renderShopDisplay();
  renderIngredients();
  updateSelectedTray();
}

function selectIngredient(ingredientId) {
  if (!state.currentIssueId) return;
  animateCat();

  if (state.selectedIngredientIds.length >= 2) {
    state.selectedIngredientIds = [];
  }

  state.selectedIngredientIds.push(ingredientId);
  els.feedback.textContent = "";
  updateSelectedTray();
  renderIngredients();
}

function getHalfSuccessText(issue, matchedIngredientId) {
  const hint = getHintById(issue.halfSuccessHintId);
  if (!hint) return "猫大师眯起眼：有一味对了，但话还没说完整。";
  if (hint.type === "shared") return hint.sharedHint || hint.matches[0]?.text || "有一味对了。";
  return hint.matches.find((match) => match.ingredientId === matchedIngredientId)?.text || hint.matches[0]?.text || "有一味对了。";
}

function pickNonsenseSlip() {
  const slips = state.data.nonsenseSlips;
  if (!slips.length) return "猫咪打了个哈欠，你什么也没得到。";
  const index = Math.floor(Math.random() * slips.length);
  return slips[index].text;
}

function submitSelection() {
  const issue = getIssueById(state.currentIssueId);
  if (!issue || state.selectedIngredientIds.length !== 2) {
    els.feedback.textContent = "食材还不充足哦";
    return;
  }

  const recipe = issue.recipeIngredientIds;
  if (recipeMatches(state.selectedIngredientIds, recipe)) {
    const wisdom = getWisdomById(issue.successWisdomId);
    showResult({
      title: `成功合出：${issue.foodName}`,
      body: wisdom ? wisdom.text : "猫大师点点头，但这份智慧还没写好。",
      icon: "🍜",
      mode: "success",
    });
    return;
  }

  const matchedCount = countMatchedIngredients(state.selectedIngredientIds, recipe);
  if (matchedCount === 1) {
    const matchedIngredientId = state.selectedIngredientIds.find((ingredientId) => recipe.includes(ingredientId));
    showResult({
      title: "差一点就对了",
      body: getHalfSuccessText(issue, matchedIngredientId),
      icon: "🍵",
      mode: "retry",
    });
    return;
  }

  showResult({
    title: "猫咪废话签",
    body: pickNonsenseSlip(),
    icon: "📜",
    mode: "retry",
  });
}

function showResult(result) {
  els.overlay.style.display = "flex";
  els.foodResult.textContent = result.icon;
  els.foodName.textContent = result.title;
  els.wisdomText.textContent = result.body;
  els.retryBtn.style.display = result.mode === "retry" ? "inline-block" : "none";
}

function retryCurrentIssue() {
  els.overlay.style.display = "none";
  resetSelection("已清空托盘，可以重新选择两味食材。");
}

function restartGame() {
  state.currentIssueId = null;
  state.selectedIngredientIds = [];
  els.overlay.style.display = "none";
  els.startScreen.style.display = "flex";
  els.riddleBox.textContent = "正在等待猫大师发问……";
  els.feedback.textContent = "";
  els.shopTabs.innerHTML = "";
  els.ingredients.innerHTML = "";
  updateSelectedTray();
}

async function init() {
  try {
    state.data = await loadGameData();
    renderIssueButtons();
    updateSelectedTray();
    els.submitBtn.addEventListener("click", submitSelection);
    els.retryBtn.addEventListener("click", retryCurrentIssue);
    els.restartBtn.addEventListener("click", restartGame);
  } catch (error) {
    console.error(error);
    els.riddleBox.textContent = "猫大师今天打烊了，CSV 编译数据没加载出来。请先运行 node scripts/compile-csv-to-runtime.js。";
  }
}

init();
