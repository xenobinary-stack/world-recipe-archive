
// Get recipe_id from URL (?id=2), default to 2 (Tiramisu)
const urlParams = new URLSearchParams(window.location.search);
let currentRecipeId = urlParams.get("id") || 2;
let currentLanguage = localStorage.getItem("preferred_lang") || "en";
let currentScale = 1;

// UI Static Translations
const UI_TEXT = {
    en: {
        backHome: "← Back to Home",
        prep: "Prep Time:",
        cook: "Cook / Chill Time:",
        servings: "Servings:",
        ingredients: "Ingredients",
        scale: "Scale:",
        steps: "Preparation Steps",
        notes: "Chef's Notes & Tips",
        mins: "mins",
        portions: "portions"
    },
    fr: {
        backHome: "← Retour à l'accueil",
        prep: "Préparation :",
        cook: "Cuisson / Repos :",
        servings: "Portions :",
        ingredients: "Ingrédients",
        scale: "Multiplier :",
        steps: "Étapes de préparation",
        notes: "Conseils du Chef",
        mins: "min",
        portions: "personnes"
    },
    zh: {
        backHome: "← 返回首页",
        prep: "准备耗时：",
        cook: "制作/冷藏耗时：",
        servings: "份量：",
        ingredients: "食材清单",
        scale: "配方倍数：",
        steps: "制作步骤",
        notes: "主厨贴士",
        mins: "分钟",
        portions: "人份"
    }
};

// Switch language and reload content
function changeLanguage(lang) {
    currentLanguage = lang;
    localStorage.setItem("preferred_lang", lang);
    applyUIText(lang);
    loadRecipeDetails(currentRecipeId, lang);
}

// Update static labels on page
function applyUIText(lang) {
    const t = UI_TEXT[lang] || UI_TEXT["en"];

    document.getElementById("backHomeLink").textContent = t.backHome;
    document.getElementById("labelPrep").textContent = t.prep;
    document.getElementById("labelCook").textContent = t.cook;
    document.getElementById("labelServings").textContent = t.servings;
    document.getElementById("ingredientsHeading").textContent = t.ingredients;

    const scaleLabel = document.getElementById("scaleLabel");
    if (scaleLabel) scaleLabel.textContent = t.scale;

    document.getElementById("stepsHeading").textContent = t.steps;
    document.getElementById("notesHeading").textContent = t.notes;
}

// ---------------------------------------------------------
// Ingredient quantity scaling
// ---------------------------------------------------------

function formatScaledNumber(value) {
    return Number(value.toFixed(2)).toString();
}

function parseQuantityNumber(value) {
    const trimmed = value.trim();

    // Support fractions such as 1/2 and mixed fractions such as 1 1/2.
    const mixedFraction = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);

    if (mixedFraction) {
        const denominator = Number(mixedFraction[3]);
        if (denominator === 0) return null;

        return Number(mixedFraction[1]) +
            Number(mixedFraction[2]) / denominator;
    }

    const fraction = trimmed.match(/^(\d+)\/(\d+)$/);

    if (fraction) {
        const denominator = Number(fraction[2]);
        if (denominator === 0) return null;

        return Number(fraction[1]) / denominator;
    }

    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
        return Number(trimmed);
    }

    return null;
}

function scaleQuantity(quantity, scale) {
    if (quantity === null || quantity === undefined || quantity === "") {
        return "";
    }

    const original = String(quantity).trim();

    // Support ranges such as 80-100 or 7–8.
    const rangeParts = original.split(/\s*[-–—]\s*/);

    if (rangeParts.length === 2) {
        const start = parseQuantityNumber(rangeParts[0]);
        const end = parseQuantityNumber(rangeParts[1]);

        if (start !== null && end !== null) {
            return `${formatScaledNumber(start * scale)}–${formatScaledNumber(end * scale)}`;
        }
    }

    const number = parseQuantityNumber(original);

    if (number !== null) {
        return formatScaledNumber(number * scale);
    }

    // Leave descriptive quantities unchanged.
    // Example: "as needed", "to taste".
    return original;
}
// ---------------------------------------------------------
// Scale numbers in preparation steps
// ---------------------------------------------------------

function scaleStepInstruction(instruction, scale) {

    if (scale === 1 || !instruction) {
        return instruction;
    }

    let result = instruction;

    // Chinese: 14等份、14份、14个、12块
    result = result.replace(
        /(\d+(?:\.\d+)?)\s*(等份|份|个|块|只|条)/g,
        (match, number, unit) => {
            const scaled = Number(number) * scale;
            return `${formatScaledNumber(scaled)}${unit}`;
        }
    );

    // English and French
    result = result.replace(
        /(\d+(?:\.\d+)?)\s+(?:equal\s+)?(portions?|pieces?|servings?|rolls?|buns?|balls?|parts?|morceaux|boules|pâtons)\b/gi,
        (match, number, unit) => {
            const scaled = Number(number) * scale;
            return `${formatScaledNumber(scaled)} ${unit}`;
        }
    );

    return result;
}
// Render preparation steps with selected scale
function renderSteps(data) {

    const stepsList = document.getElementById("stepsList");

    if (!stepsList) return;

    stepsList.innerHTML = "";

    if (data.steps && data.steps.length > 0) {

        data.steps.forEach(step => {

            const li = document.createElement("li");

            li.textContent = scaleStepInstruction(
                step.instruction,
                currentScale
            );

            stepsList.appendChild(li);
        });

    } else {
        stepsList.innerHTML = "<li>No steps available.</li>";
    }
}
// Change recipe scale
function changeRecipeScale(scaleValue) {
    const scale = Number(scaleValue);

    if (!Number.isFinite(scale) || scale <= 0) return;

    currentScale = scale;

    if (window.currentRecipeData) {
        renderIngredients(window.currentRecipeData, currentLanguage);
        // Update preparation steps
        renderSteps(window.currentRecipeData);

        const data = window.currentRecipeData;
        const t = UI_TEXT[currentLanguage] || UI_TEXT.en;

        const scaledServings = Number(data.servings) * currentScale;

        const servingsText = Number.isFinite(scaledServings) && data.servings
            ? formatScaledNumber(scaledServings)
            : (data.servings || "—");

        document.getElementById("servings").textContent =
            `${servingsText} ${t.portions}`;
    }
}

// Render ingredients with selected scale
function renderIngredients(data, lang) {
    const ingredientsList = document.getElementById("ingredientsList");
    ingredientsList.innerHTML = "";

    // Group ingredients by section
    const sections = {};

    (data.ingredients || []).forEach(item => {
        const sec = item.section || "main";

        if (!sections[sec]) {
            sections[sec] = [];
        }

        sections[sec].push(item);
    });

    // Section label translations
    const sectionLabels = {
        en: {
            ingredients: "🥕 Ingredients",
            dough: "🍞 Dough",
            crust: "🥧 Crust",
            filling: "🍎 Filling",
            topping: "✨ Topping",
            cake: "🍰 Cake",
            marinade: "🥣 Marinade",
            coating: "🌾 Coating",
            assembly: "🍔 Assembly",
            stir_fry: "🍳 Stir Fry",
            flavor_option: "🍎 Flavor Option",
            poolish: "🍎 Poolish"
        },

        fr: {
            ingredients: "🥕 Ingrédients",
            dough: "🍞 Pâte à pain",
            crust: "🥧 Pâte brisée",
            filling: "🍎 Garniture",
            topping: "✨ Finition",
            cake: "🍰 Gâteau",
            marinade: "🥣 Marinade",
            coating: "🌾 Enrobage",
            assembly: "🍔 Assemblage",
            stir_fry: "🍳 Faire Sauter",
            flavor_option: "🍎 Option de saveur",
            poolish: "🍎 Poolish"
        },

        zh: {
            ingredients: "🥕 食材",
            dough: "🍞 面团",
            crust: "🥧 饼皮",
            filling: "🍎 馅料",
            topping: "✨ 表面装饰",
            cake: "🍰 蛋糕",
            marinade: "🥣 腌料",
            coating: "🌾 裹粉",
            assembly: "🍔 组装",
            stir_fry: "🍳 炒菜",
            flavor_option: "🍎 可选口味",
            poolish: "🍎 波兰种"
        }
    };

    const labels = sectionLabels[lang] || sectionLabels.en;

    Object.keys(sections).forEach(sec => {

        // Section heading
        const heading = document.createElement("li");

        heading.style.fontWeight = "bold";
        heading.style.marginTop = "12px";
        heading.style.listStyle = "none";
        heading.textContent = labels[sec] || sec;

        ingredientsList.appendChild(heading);

        // Items under this section
        sections[sec].forEach(item => {
            const li = document.createElement("li");

            const quantity = scaleQuantity(
                item.quantity,
                currentScale
            );

            li.textContent =
                `${quantity} ${item.unit || ""} ${item.name}`.trim();

            ingredientsList.appendChild(li);
        });
    });
}

// ---------------------------------------------------------
// Fetch and render recipe from SQLite API
// ---------------------------------------------------------

async function loadRecipeDetails(recipeId, lang) {
    try {
        const response = await fetch(`/api/recipe/${recipeId}?lang=${lang}`);

        if (!response.ok) {
            throw new Error("Recipe not found");
        }

        // Highlight the active language button
        document.querySelectorAll(".lang-btn").forEach(btn => {
            btn.classList.remove("active");
        });

        const activeBtn = document.getElementById(`btn-${lang}`);

        if (activeBtn) {
            activeBtn.classList.add("active");
        }

        const data = await response.json();
        const t = UI_TEXT[lang] || UI_TEXT["en"];

        // 1. Basic Info
        document.getElementById("pageTitle").textContent =
            `${data.name} - Recipe Archive`;

        document.getElementById("recipeTitle").textContent = data.name;

        document.getElementById("recipeDescription").textContent =
            data.description || "";

        document.getElementById("recipeCountry").textContent =
            data.country ? `🌍 ${data.country}` : "";

        document.getElementById("recipeCategory").textContent =
            data.category ? `🏷 ${data.category}` : "";

        document.getElementById("recipeDifficulty").textContent =
            data.difficulty ? `⭐ ${data.difficulty}` : "";

        document.getElementById("prepTime").textContent =
            `${data.prep_time || "—"} ${t.mins}`;

        document.getElementById("cookTime").textContent =
            `${data.cook_time || "—"} ${t.mins}`;

        // Scale servings
        const scaledServings = Number(data.servings) * currentScale;

        const servingsText = Number.isFinite(scaledServings) && data.servings
            ? formatScaledNumber(scaledServings)
            : (data.servings || "—");

        document.getElementById("servings").textContent =
            `${servingsText} ${t.portions}`;

        // 2. Ingredients
        window.currentRecipeData = data;

        renderIngredients(data, lang);

        // 3. Numbered Steps
        renderSteps(data);

        // 4. Notes
        const notesSection = document.getElementById("notesSection");

        if (data.note) {
            notesSection.style.display = "block";

            document.getElementById("recipeNotes").textContent =
                data.note;
        } else {
            notesSection.style.display = "none";
        }

        // 5. Load Photo from Database
        const photoImg = document.getElementById("recipePhoto");
        const photoCaption = document.getElementById("photoCaption");

        if (data.photo && data.photo.file_path) {

            // Handle path whether it includes "images/" or just the filename
            let path = data.photo.file_path;

            if (!path.startsWith("images/") && !path.startsWith("http")) {
                path = "images/" + path;
            }

            photoImg.src = path;

            photoImg.alt =
                data.photo.caption || data.name || "Recipe Photo";

            if (photoCaption) {
                photoCaption.textContent = data.photo.caption || "";
            }

        } else {
            // Default placeholder if no photo in database
            photoImg.src = "images/dessert.jpg";
        }

    } catch (err) {
        console.error("Error loading recipe:", err);

        document.getElementById("recipeTitle").textContent =
            "Recipe Not Found";
    }
}

// ---------------------------------------------------------
// Initial load
// ---------------------------------------------------------

applyUIText(currentLanguage);
loadRecipeDetails(currentRecipeId, currentLanguage);
