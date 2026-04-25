const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const csvDir = path.join(root, "cat_fortune_csv_exports");
const outputPath = path.join(root, "content", "runtime-data.json");

const files = {
  shops: "cat_fortune_shops.csv",
  ingredients: "cat_fortune_ingredients.csv",
  issueMaster: "cat_fortune_issue_master_compact.csv",
  recipes: "cat_fortune_recipes_and_half_success_hints.csv",
  wisdom: "cat_fortune_success_wisdom.csv",
  nonsense: "cat_fortune_nonsense_slips.csv",
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  text = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (inQuotes) {
      if (char === "\"" && next === "\"") {
        field += "\"";
        index += 1;
      } else if (char === "\"") {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === "\"") {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }

  const headers = rows.shift();
  if (!headers) return [];

  return rows
    .filter((cells) => cells.some((cell) => cell.trim() !== ""))
    .map((cells) => {
      const item = {};
      headers.forEach((header, index) => {
        item[header.trim()] = (cells[index] || "").trim();
      });
      return item;
    });
}

function readCsv(fileName) {
  const filePath = path.join(csvDir, fileName);
  return parseCsv(fs.readFileSync(filePath, "utf8"));
}

function unique(values) {
  return Array.from(new Set(values));
}

function assertUnique(rows, key, label, errors) {
  const seen = new Set();
  for (const row of rows) {
    const value = row[key];
    if (!value) {
      errors.push(`${label} row is missing ${key}.`);
      continue;
    }
    if (seen.has(value)) {
      errors.push(`${label} contains duplicate ${key}: ${value}`);
    }
    seen.add(value);
  }
}

function byKey(rows, key) {
  return new Map(rows.map((row) => [row[key], row]));
}

const sourceRows = {
  shops: readCsv(files.shops),
  ingredients: readCsv(files.ingredients),
  issueMaster: readCsv(files.issueMaster),
  recipes: readCsv(files.recipes),
  wisdom: readCsv(files.wisdom),
  nonsense: readCsv(files.nonsense),
};

const errors = [];
const warnings = [];

assertUnique(sourceRows.shops, "shop_id", "shops", errors);
assertUnique(sourceRows.ingredients, "ingredient_name", "ingredients", errors);
assertUnique(sourceRows.issueMaster, "issue_id", "issue master", errors);
assertUnique(sourceRows.recipes, "issue_id", "recipes", errors);
assertUnique(sourceRows.wisdom, "issue_id", "success wisdom", errors);
assertUnique(sourceRows.nonsense, "slip_id", "nonsense slips", errors);

const shopById = byKey(sourceRows.shops, "shop_id");
const ingredientByName = byKey(sourceRows.ingredients, "ingredient_name");
const recipeByIssue = byKey(sourceRows.recipes, "issue_id");
const wisdomByIssue = byKey(sourceRows.wisdom, "issue_id");

const ingredientsByShop = {};
for (const row of sourceRows.ingredients) {
  if (!shopById.has(row.shop_id)) {
    errors.push(`Ingredient ${row.ingredient_name} references missing shop_id ${row.shop_id}.`);
  }
  if (!ingredientsByShop[row.shop_id]) ingredientsByShop[row.shop_id] = [];
  ingredientsByShop[row.shop_id].push(row.ingredient_name);
}

const shops = sourceRows.shops.map((row, index) => ({
  id: row.shop_id,
  name: row.front_name,
  shortName: row.short_name,
  description: row.description,
  npc: row.npc,
  doorType: row.door_type,
  ingredientIds: ingredientsByShop[row.shop_id] || [],
  order: index + 1,
}));

const ingredients = sourceRows.ingredients.map((row, index) => ({
  id: row.ingredient_name,
  name: row.ingredient_name,
  description: row.ingredient_desc,
  shopId: row.shop_id,
  shopName: row.shop_name,
  order: index + 1,
}));

const recipes = [];
const halfSuccessHints = [];
const successWisdom = [];
const issues = [];

for (const row of sourceRows.issueMaster) {
  const issueId = row.issue_id;
  const recipeRow = recipeByIssue.get(issueId);
  const wisdomRow = wisdomByIssue.get(issueId);

  if (!recipeRow) errors.push(`Issue ${issueId} is missing from recipes CSV.`);
  if (!wisdomRow) errors.push(`Issue ${issueId} is missing from success wisdom CSV.`);
  if (!ingredientByName.has(row.ingredient_a)) errors.push(`Issue ${issueId} references missing ingredient_a ${row.ingredient_a}.`);
  if (!ingredientByName.has(row.ingredient_b)) errors.push(`Issue ${issueId} references missing ingredient_b ${row.ingredient_b}.`);

  const ingredientA = ingredientByName.get(row.ingredient_a);
  const ingredientB = ingredientByName.get(row.ingredient_b);
  const shopId = ingredientA ? ingredientA.shop_id : "";
  const baseShopIngredients = ingredientsByShop[shopId] || [];
  const recipeIngredientIds = [row.ingredient_a, row.ingredient_b];
  const availableIngredientIds = unique([...baseShopIngredients, ...recipeIngredientIds]);
  const crossShop = ingredientA && ingredientB && ingredientA.shop_id !== ingredientB.shop_id;

  if (crossShop) {
    warnings.push(`${issueId} recipe spans shops (${row.ingredient_a}/${ingredientA.shop_id}, ${row.ingredient_b}/${ingredientB.shop_id}); mapped to ${shopId} and added both recipe ingredients to playable list.`);
  }

  const hintType = recipeRow ? recipeRow.hint_type : row.half_success_type;
  const hint = {
    id: `hint-${issueId}`,
    issueId,
    type: hintType,
    matches: [],
    sharedHint: null,
  };

  if (recipeRow) {
    if (hintType === "shared") {
      hint.sharedHint = recipeRow.hint_1;
      hint.matches.push({
        ingredientId: row.ingredient_a,
        label: recipeRow.match_label_1,
        text: recipeRow.hint_1,
      });
    } else {
      hint.matches.push({
        ingredientId: row.ingredient_a,
        label: recipeRow.match_label_1,
        text: recipeRow.hint_1,
      });
      hint.matches.push({
        ingredientId: row.ingredient_b,
        label: recipeRow.match_label_2,
        text: recipeRow.hint_2,
      });
    }
  }

  recipes.push({
    issueId,
    ingredientIds: recipeIngredientIds,
    foodName: row.food_name,
  });
  halfSuccessHints.push(hint);
  successWisdom.push({
    id: `wisdom-${issueId}`,
    issueId,
    foodName: wisdomRow ? wisdomRow.food_name : row.food_name,
    text: wisdomRow ? wisdomRow.success_wisdom : row.success_wisdom,
  });
  issues.push({
    id: issueId,
    displayTitle: `${issueId} · ${row.food_name}`,
    shopId,
    recipeId: issueId,
    halfSuccessHintId: `hint-${issueId}`,
    successWisdomId: `wisdom-${issueId}`,
    foodName: row.food_name,
    recipeIngredientIds,
    availableIngredientIds,
    source: {
      issueMaster: files.issueMaster,
      recipe: files.recipes,
      successWisdom: files.wisdom,
      shopMapping: crossShop ? "derived-from-ingredient-a-with-cross-shop-playable-list" : "derived-from-ingredient-a",
    },
  });
}

for (const row of sourceRows.recipes) {
  if (!byKey(sourceRows.issueMaster, "issue_id").has(row.issue_id)) {
    errors.push(`Recipe ${row.issue_id} is not present in issue master CSV.`);
  }
}

const nonsenseSlips = sourceRows.nonsense.map((row) => ({
  id: row.slip_id,
  text: row.text,
}));

const runtimeData = {
  meta: {
    projectId: "cat-fortune-v2",
    dataVersion: "csv-runtime-v1",
    generatedBy: "scripts/compile-csv-to-runtime.js",
    sourceDir: "cat_fortune_csv_exports",
    sourceFiles: Object.values(files),
    notes: [
      "CSV files are editable source data; this JSON is generated runtime data for the static front-end.",
      "Issue shop mapping is derived from ingredient_a because the CSV source does not include an explicit issue shop field.",
    ],
    warnings,
  },
  shops,
  ingredients,
  ingredientsByShop,
  issues,
  recipes,
  halfSuccessHints,
  successWisdom,
  nonsenseSlips,
};

if (errors.length) {
  console.log("CSV compile failed:");
  for (const error of errors) console.log(`- ${error}`);
  process.exit(1);
}

fs.writeFileSync(outputPath, JSON.stringify(runtimeData, null, 2) + "\n");

console.log("CSV runtime compile report");
console.log("");
console.log("Consumed CSV files:");
for (const fileName of Object.values(files)) console.log(`- ${fileName}`);
console.log("");
console.log(`Generated: ${path.relative(root, outputPath)}`);
console.log(`Shops: ${shops.length}`);
console.log(`Ingredients: ${ingredients.length}`);
console.log(`Issues: ${issues.length}`);
console.log(`Recipes: ${recipes.length}`);
console.log(`Half-success hints: ${halfSuccessHints.length}`);
console.log(`Success wisdom entries: ${successWisdom.length}`);
console.log(`Nonsense slips: ${nonsenseSlips.length}`);
console.log(`Warnings: ${warnings.length}`);
for (const warning of warnings) console.log(`- ${warning}`);

