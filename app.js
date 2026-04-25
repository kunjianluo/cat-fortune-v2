const state = {
  data: null,
  currentIssueId: null,
  currentShopId: null,
  selectedIngredients: [],
};

const els = {
  startScreen: document.getElementById('start-screen'),
  issueButtons: document.getElementById('issue-buttons'),
  catMaster: document.getElementById('cat-master'),
  riddleBox: document.getElementById('riddle-box'),
  shopTabs: document.getElementById('shop-tabs'),
  ingredients: document.getElementById('ingredients'),
  selectedDisplay: document.getElementById('selected-display'),
  overlay: document.getElementById('overlay'),
  foodResult: document.getElementById('food-result'),
  foodName: document.getElementById('food-name'),
  wisdomText: document.getElementById('wisdom-text'),
  restartBtn: document.getElementById('restart-btn'),
};

async function loadGameData() {
  const response = await fetch('./content/game-data.json', { cache: 'no-store' });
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

function updateSelectedTray() {
  if (!state.selectedIngredients.length) {
    els.selectedDisplay.textContent = '还没有选食材';
    return;
  }
  els.selectedDisplay.textContent = state.selectedIngredients.join(' + ');
}

function animateCat() {
  els.catMaster.style.transform = 'scale(1.15)';
  window.setTimeout(() => {
    els.catMaster.style.transform = 'scale(1)';
  }, 180);
}

function resetSelection() {
  state.selectedIngredients = [];
  updateSelectedTray();
  renderIngredients();
}

function renderIssueButtons() {
  els.issueButtons.innerHTML = '';

  state.data.issues.forEach((issue) => {
    const button = document.createElement('button');
    button.className = 'issue-btn';
    button.type = 'button';
    button.textContent = issue.title;
    button.addEventListener('click', () => startGame(issue.id));
    els.issueButtons.appendChild(button);
  });
}

function renderShopTabs() {
  els.shopTabs.innerHTML = '';

  state.data.shops.forEach((shop) => {
    const button = document.createElement('button');
    button.className = `tab-btn${shop.id === state.currentShopId ? ' active' : ''}`;
    button.type = 'button';
    button.textContent = shop.name;
    button.addEventListener('click', () => switchShop(shop.id));
    els.shopTabs.appendChild(button);
  });
}

function renderIngredients() {
  els.ingredients.innerHTML = '';
  const shop = getShopById(state.currentShopId);
  if (!shop) {
    return;
  }

  shop.ingredients.forEach((ingredientName) => {
    const button = document.createElement('button');
    button.className = 'ingredient';
    button.type = 'button';
    button.textContent = ingredientName;
    if (state.selectedIngredients.includes(ingredientName)) {
      button.classList.add('selected');
    }
    button.addEventListener('click', () => selectIngredient(ingredientName));
    els.ingredients.appendChild(button);
  });
}

function startGame(issueId) {
  const issue = getIssueById(issueId);
  state.currentIssueId = issueId;
  state.currentShopId = issue.shop;
  state.selectedIngredients = [];

  els.startScreen.style.display = 'none';
  els.riddleBox.textContent = issue.riddle;

  renderShopTabs();
  renderIngredients();
  updateSelectedTray();
}

function switchShop(shopId) {
  state.currentShopId = shopId;
  resetSelection();
  renderShopTabs();
}

function selectIngredient(name) {
  animateCat();

  if (state.selectedIngredients.length === 2) {
    state.selectedIngredients = [];
  }

  if (state.selectedIngredients.includes(name)) {
    state.selectedIngredients = state.selectedIngredients.filter((item) => item !== name);
  } else {
    state.selectedIngredients.push(name);
  }

  updateSelectedTray();
  renderIngredients();

  if (state.selectedIngredients.length === 2) {
    window.setTimeout(checkSynthesis, 180);
  }
}

function checkSynthesis() {
  const issue = getIssueById(state.currentIssueId);
  const recipe = issue.recipe;
  const isMatch = state.selectedIngredients.includes(recipe[0]) && state.selectedIngredients.includes(recipe[1]);
  const isSameShop = state.currentShopId === issue.shop;

  if (isMatch && isSameShop) {
    showResult(issue);
    return;
  }

  els.riddleBox.textContent = issue.failText || '猫大师：『不对，这味道简直是灾难。再试一次！』';
  resetSelection();
}

function showResult(issue) {
  els.overlay.style.display = 'flex';
  els.foodResult.textContent = issue.foodIcon;
  els.foodName.textContent = issue.foodName;
  els.wisdomText.textContent = issue.wisdom;
}

function restartGame() {
  state.currentIssueId = null;
  state.currentShopId = state.data.shops[0]?.id ?? null;
  state.selectedIngredients = [];
  els.overlay.style.display = 'none';
  els.startScreen.style.display = 'flex';
  els.riddleBox.textContent = '...';
  updateSelectedTray();
  renderShopTabs();
  renderIngredients();
}

async function init() {
  try {
    state.data = await loadGameData();
    state.currentShopId = state.data.shops[0]?.id ?? null;
    renderIssueButtons();
    renderShopTabs();
    renderIngredients();
    updateSelectedTray();
    els.restartBtn.addEventListener('click', restartGame);
  } catch (error) {
    console.error(error);
    els.riddleBox.textContent = '猫大师今天打烊了，内容没加载出来。';
  }
}

init();
