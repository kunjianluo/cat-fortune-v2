const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const contentDir = path.join(root, "content");

const expectedFiles = [
  "meta.json",
  "taxonomy.json",
  "shops.json",
  "ingredients.json",
  "issues.json",
  "half-success-hints.json",
  "success-wisdom.json",
  "nonsense-slips.json",
  "failure-penalties.json",
  "ui-copy.json",
];

const data = {};
const issues = [];

function addIssue(message) {
  issues.push(message);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function typeName(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  return typeof value;
}

function requireObject(fileName) {
  if (!isPlainObject(data[fileName])) {
    addIssue(`${fileName} must contain a top-level object.`);
    return false;
  }
  return true;
}

function requireArray(fileName, key) {
  if (!requireObject(fileName)) return [];
  const value = data[fileName][key];
  if (!Array.isArray(value)) {
    addIssue(`${fileName} must contain "${key}" as an array; found ${typeName(value)}.`);
    return [];
  }
  return value;
}

function requireFields(fileName, obj, fields, context) {
  for (const field of fields) {
    if (!(field in obj)) {
      addIssue(`${fileName} ${context} is missing required field "${field}".`);
    }
  }
}

function requireStringFields(fileName, obj, fields, context) {
  for (const field of fields) {
    if (field in obj && typeof obj[field] !== "string") {
      addIssue(`${fileName} ${context} field "${field}" must be a string; found ${typeName(obj[field])}.`);
    }
  }
}

function requireNumberFields(fileName, obj, fields, context) {
  for (const field of fields) {
    if (field in obj && typeof obj[field] !== "number") {
      addIssue(`${fileName} ${context} field "${field}" must be a number; found ${typeName(obj[field])}.`);
    }
  }
}

function requireUniqueIds(fileName, items, label) {
  const seen = new Set();
  for (const [index, item] of items.entries()) {
    if (!isPlainObject(item)) {
      addIssue(`${fileName} ${label}[${index}] must be an object; found ${typeName(item)}.`);
      continue;
    }
    if (typeof item.id !== "string" || item.id.trim() === "") {
      addIssue(`${fileName} ${label}[${index}] must have a non-empty string id.`);
      continue;
    }
    if (seen.has(item.id)) {
      addIssue(`${fileName} contains duplicate ${label} id "${item.id}".`);
    }
    seen.add(item.id);
  }
}

function loadJsonFiles() {
  if (!fs.existsSync(contentDir)) {
    addIssue(`Missing content directory: ${contentDir}`);
    return;
  }

  const jsonFiles = fs.readdirSync(contentDir).filter((file) => file.endsWith(".json")).sort();
  for (const fileName of jsonFiles) {
    const filePath = path.join(contentDir, fileName);
    try {
      data[fileName] = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (error) {
      addIssue(`${fileName} failed to parse: ${error.message}`);
    }
  }

  for (const fileName of expectedFiles) {
    if (!(fileName in data)) {
      addIssue(`Missing expected content file: ${fileName}`);
    }
  }
}

function validateMeta() {
  const fileName = "meta.json";
  if (!requireObject(fileName)) return;

  const required = ["project_id", "title", "version", "design_resolution", "theme_keywords", "default_locale"];
  requireFields(fileName, data[fileName], required, "root");
  requireStringFields(fileName, data[fileName], ["project_id", "title", "version", "design_resolution", "default_locale"], "root");

  if ("theme_keywords" in data[fileName]) {
    const keywords = data[fileName].theme_keywords;
    if (!Array.isArray(keywords) || keywords.some((item) => typeof item !== "string")) {
      addIssue(`${fileName} root field "theme_keywords" must be an array of strings.`);
    }
  }
}

function validateTaxonomy() {
  const categories = requireArray("taxonomy.json", "categories");
  for (const [index, category] of categories.entries()) {
    const context = `categories[${index}]`;
    if (!isPlainObject(category)) {
      addIssue(`taxonomy.json ${context} must be an object; found ${typeName(category)}.`);
      continue;
    }
    requireFields("taxonomy.json", category, ["id", "name", "order", "children"], context);
    requireStringFields("taxonomy.json", category, ["id", "name"], context);
    requireNumberFields("taxonomy.json", category, ["order"], context);
    if ("children" in category && !Array.isArray(category.children)) {
      addIssue(`taxonomy.json ${context} field "children" must be an array.`);
    }
  }
}

function validateShops() {
  const shops = requireArray("shops.json", "shops");
  for (const [index, shop] of shops.entries()) {
    const context = `shops[${index}]`;
    if (!isPlainObject(shop)) {
      addIssue(`shops.json ${context} must be an object; found ${typeName(shop)}.`);
      continue;
    }
    requireFields("shops.json", shop, ["id", "name", "short_name", "order"], context);
    requireStringFields("shops.json", shop, ["id", "name", "short_name"], context);
    requireNumberFields("shops.json", shop, ["order"], context);
  }
  requireUniqueIds("shops.json", shops, "shops");
}

function validateSimpleArrays() {
  requireArray("ingredients.json", "ingredients");
  requireArray("issues.json", "issues");
  requireArray("half-success-hints.json", "half_success_hints");
  requireArray("success-wisdom.json", "success_wisdom");
  requireArray("nonsense-slips.json", "nonsense_slips");
  requireArray("failure-penalties.json", "failure_penalties");
  requireObject("ui-copy.json");

  const ingredients = Array.isArray(data["ingredients.json"] && data["ingredients.json"].ingredients)
    ? data["ingredients.json"].ingredients
    : [];
  const issuesList = Array.isArray(data["issues.json"] && data["issues.json"].issues)
    ? data["issues.json"].issues
    : [];

  if (ingredients.length) requireUniqueIds("ingredients.json", ingredients, "ingredients");
  if (issuesList.length) requireUniqueIds("issues.json", issuesList, "issues");
}

function printReport() {
  console.log("Content validation report");
  console.log("");

  const parsedFiles = Object.keys(data).sort();
  if (parsedFiles.length) {
    console.log("Parsed files:");
    for (const fileName of parsedFiles) {
      const value = data[fileName];
      const keys = isPlainObject(value) ? Object.keys(value).join(", ") || "(none)" : `(top-level ${typeName(value)})`;
      console.log(`- ${fileName}: ${keys}`);
    }
  } else {
    console.log("Parsed files: none");
  }

  console.log("");
  if (issues.length) {
    console.log("Validation failed:");
    for (const issue of issues) {
      console.log(`- ${issue}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log("Validation passed.");
}

loadJsonFiles();
validateMeta();
validateTaxonomy();
validateShops();
validateSimpleArrays();
printReport();

