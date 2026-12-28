import { RECIPE_CATEGORIES } from '../constants/recipes.js'

export const GEMINI_IMPORT_PROMPT = `Actuá como asistente de cocina y convertí las recetas que te voy a pasar a continuación en un documento Markdown limpio para importar en mi app "Nuestra Cocina".

Reglas estrictas de formato:
1. Separá cada receta con una línea "---" y empezá cada una con "# Título de la receta".
2. Usá SOLO una de estas categorías exactas: Almuerzo / Cena, Proteico, Desayuno / Merienda, Postre, Meal Prep.
3. En "## Ingredientes", usá SIEMPRE el formato "cantidad unidad | nombre" (por ejemplo: "- 200 g | Pechuga de pollo", "- 1/2 taza | Avena", "- 2 u | Huevos", "- a gusto | Sal y pimienta").
4. En "## Pasos", numerá cada paso (1., 2., 3.).
5. Si la receta tiene foto/URL, ponela en "Imagen:"; si no tiene, dejá "Imagen:" vacío.
6. SIEMPRE calculá y completá los macros estimados por porción (**Kcal**, **Proteína**, **Carbohidratos**, **Grasas** en números, nunca vacíos) y escribí una breve **Nota nutricional** (1-2 oraciones en español) basada en los ingredientes y porciones.
7. Devolvé ÚNICAMENTE el bloque Markdown (sin texto extra antes ni después).

Plantilla exacta a seguir por cada receta:

# Título de la receta

- **Categoría:** Almuerzo / Cena
- **Porciones:** 2
- **Tiempo:** 25 min
- **Imagen:**
- **Kcal:** 480
- **Proteína:** 38
- **Carbohidratos:** 42
- **Grasas:** 16
- **Nota nutricional:** Plato equilibrado y alto en proteína magra, ideal para recuperarse después de entrenar.

## Ingredientes
- 300 g | Pechuga de pollo
- 1 cda | Aceite de oliva
- a gusto | Sal y pimienta

## Pasos
1. Primer paso de la preparación.
2. Segundo paso de la preparación.

## Consejos
Consejos opcionales, variantes o conservación.

---

Acá van mis recetas para convertir:
[PEGÁ TUS RECETAS ACÁ]`

const KNOWN_UNITS = new Set([
  'g',
  'gr',
  'grs',
  'gramo',
  'gramos',
  'kg',
  'kilo',
  'kilos',
  'mg',
  'ml',
  'cc',
  'l',
  'lt',
  'litro',
  'litros',
  'cdita',
  'cditas',
  'cucharadita',
  'cucharaditas',
  'cda',
  'cdas',
  'cucharada',
  'cucharadas',
  'taza',
  'tazas',
  'vaso',
  'vasos',
  'u',
  'un',
  'unidad',
  'unidades',
  'pizca',
  'pizcas',
  'diente',
  'dientes',
  'feta',
  'fetas',
  'rodaja',
  'rodajas',
  'rebanada',
  'rebanadas',
  'lata',
  'latas',
  'paquete',
  'paquetes',
  'atado',
  'atados',
  'rama',
  'ramas',
  'hoja',
  'hojas',
  'puñado',
  'puñados',
  'chorrito',
  'sobre',
  'sobres',
  'scoop',
  'scoops',
])

const UNICODE_FRACTIONS = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 0.33,
  '⅔': 0.67,
  '⅛': 0.125,
}

function normalizeKey(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s/]/g, '')
    .trim()
}

export function normalizeRecipeTitle(title = '') {
  return String(title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function normalizeUnit(rawUnit = '') {
  const clean = rawUnit.trim().toLowerCase()
  const aliases = {
    gr: 'g',
    grs: 'g',
    gramo: 'g',
    gramos: 'g',
    kilo: 'kg',
    kilos: 'kg',
    lt: 'l',
    litro: 'l',
    litros: 'l',
    cc: 'ml',
    cucharadita: 'cdita',
    cucharaditas: 'cdita',
    cditas: 'cdita',
    cucharada: 'cda',
    cucharadas: 'cda',
    cdas: 'cda',
    un: 'u',
    unidad: 'u',
    unidades: 'u',
  }
  return aliases[clean] || rawUnit.trim()
}

function mapCategory(rawValue = '') {
  const norm = normalizeKey(rawValue)
  if (!norm) return RECIPE_CATEGORIES[0]

  const exact = RECIPE_CATEGORIES.find((cat) => normalizeKey(cat) === norm)
  if (exact) return exact

  if (norm.includes('protei')) return 'Proteico'
  if (norm.includes('desayuno') || norm.includes('merienda')) {
    return 'Desayuno / Merienda'
  }
  if (norm.includes('postre') || norm.includes('dulce')) return 'Postre'
  if (norm.includes('meal') || norm.includes('vianda') || norm.includes('prep')) {
    return 'Meal Prep'
  }
  if (norm.includes('almuerzo') || norm.includes('cena')) {
    return 'Almuerzo / Cena'
  }

  return RECIPE_CATEGORIES[0]
}

/**
 * Parses numeric tokens including fractions ("1/2", "1 1/2", "½") and Spanish commas ("1,5").
 */
export function parseNumericValue(raw) {
  if (raw === null || raw === undefined) return null
  let str = String(raw).trim()
  if (!str) return null

  // Replace unicode fractions with decimal values
  for (const [symbol, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (str === symbol) return val
    if (str.includes(symbol)) {
      const parts = str.split(symbol)
      const whole = Number.parseFloat(parts[0].trim().replace(',', '.'))
      if (Number.isFinite(whole)) return Math.round((whole + val) * 100) / 100
      return val
    }
  }

  // Mixed fraction e.g. "1 1/2"
  const mixedMatch = str.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/)
  if (mixedMatch) {
    const whole = Number(mixedMatch[1])
    const num = Number(mixedMatch[2])
    const den = Number(mixedMatch[3])
    if (den > 0) return Math.round((whole + num / den) * 100) / 100
  }

  // Simple fraction e.g. "1/2"
  const fracMatch = str.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (fracMatch) {
    const num = Number(fracMatch[1])
    const den = Number(fracMatch[2])
    if (den > 0) return Math.round((num / den) * 100) / 100
  }

  // Standard number or comma decimal e.g. "250", "1,5", "42g", "~450 kcal"
  const numMatch = str.replace(',', '.').match(/-?\d+(?:\.\d+)?/)
  if (!numMatch) return null
  const parsed = Number(numMatch[0])
  return Number.isFinite(parsed) ? parsed : null
}

function parsePrepTimeMinutes(raw) {
  if (!raw) return ''
  const str = String(raw).toLowerCase().trim()
  if (!str) return ''

  let total = 0
  const hourMatch = str.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hs|hora|horas)\b/)
  const minMatch = str.match(/(\d+(?:[.,]\d+)?)\s*(?:m|min|mins|minuto|minutos)\b/)

  if (hourMatch) {
    total += Math.round(Number(hourMatch[1].replace(',', '.')) * 60)
  }
  if (minMatch) {
    total += Math.round(Number(minMatch[1].replace(',', '.')))
  }

  if (total > 0) return String(total)

  const fallback = parseNumericValue(str)
  return fallback !== null && fallback >= 0 ? String(Math.round(fallback)) : ''
}

function extractImageUrl(raw) {
  if (!raw) return ''
  const trimmed = String(raw).trim()
  if (!trimmed) return ''

  // Markdown image: ![alt](url)
  const mdImg = trimmed.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i)
  if (mdImg) return mdImg[1]

  // Markdown link: [label](url)
  const mdLink = trimmed.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i)
  if (mdLink) return mdLink[1]

  // Plain URL (strip surrounding <> if present)
  const plainUrl = trimmed.match(/https?:\/\/[^\s)>]+/i)
  if (plainUrl) return plainUrl[0]

  return ''
}

function parseIngredientLine(rawLine) {
  const cleaned = rawLine
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s*/, '')
    .replace(/^\[\s?[xX]?\s?\]\s*/, '')
    .trim()

  if (!cleaned) return null

  // Preferred pipe-delimited format: "200 g | Pechuga de pollo" or "a gusto | Sal"
  if (cleaned.includes('|')) {
    const [leftRaw, ...rightParts] = cleaned.split('|')
    const left = leftRaw.trim()
    const name = rightParts.join('|').trim()
    if (!name) return null

    if (!left) {
      return { quantity: '', unit: '', name }
    }

    // Check "a gusto" / non-numeric unit on left side
    const qtyMatch = left.match(
      /^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+\s*[¼½¾⅓⅔⅛]|[¼½¾⅓⅔⅛]|\d+(?:[.,]\d+)?)\s*(.*)$/,
    )
    if (qtyMatch) {
      const qty = parseNumericValue(qtyMatch[1])
      const unit = normalizeUnit(qtyMatch[2] || '')
      return {
        quantity: qty !== null ? String(qty) : '',
        unit,
        name,
      }
    }

    return {
      quantity: '',
      unit: normalizeUnit(left),
      name,
    }
  }

  // Fallback natural Spanish format: "300 g de pechuga de pollo" / "1/2 taza de avena" / "2 huevos"
  const naturalMatch = cleaned.match(
    /^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+\s*[¼½¾⅓⅔⅛]|[¼½¾⅓⅔⅛]|\d+(?:[.,]\d+)?)\s+(.+)$/,
  )
  if (naturalMatch) {
    const qty = parseNumericValue(naturalMatch[1])
    const rest = naturalMatch[2].trim()

    // Check if first token of rest is a known unit
    const unitSplit = rest.match(/^([^\s.,]+)\.?\s+(.*)$/)
    if (unitSplit && KNOWN_UNITS.has(unitSplit[1].toLowerCase())) {
      const unit = normalizeUnit(unitSplit[1])
      let name = unitSplit[2].trim()
      // Strip leading Spanish connector "de " / "del "
      name = name.replace(/^(?:de|del)\s+/i, '').trim()
      if (name) {
        return {
          quantity: qty !== null ? String(qty) : '',
          unit,
          name: name.charAt(0).toUpperCase() + name.slice(1),
        }
      }
    }

    // Quantity attached directly to unit like "300g de pollo"
    const compactMatch = cleaned.match(
      /^(\d+(?:[.,]\d+)?)(g|gr|grs|kg|ml|cc|l|lt)\s+(?:de\s+)?(.+)$/i,
    )
    if (compactMatch) {
      const compactQty = parseNumericValue(compactMatch[1])
      const unit = normalizeUnit(compactMatch[2])
      const name = compactMatch[3].trim()
      return {
        quantity: compactQty !== null ? String(compactQty) : '',
        unit,
        name: name.charAt(0).toUpperCase() + name.slice(1),
      }
    }

    return {
      quantity: qty !== null ? String(qty) : '',
      unit: 'u',
      name: rest.charAt(0).toUpperCase() + rest.slice(1),
    }
  }

  return {
    quantity: '',
    unit: '',
    name: cleaned,
  }
}

function splitMarkdownIntoRecipeBlocks(markdown) {
  let content = String(markdown || '').trim()
  if (!content) return []

  // Unwrap outer fenced markdown code block if Gemini wrapped the entire output in ```markdown ... ```
  const fencedMatch = content.match(
    /^```(?:markdown|md)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i,
  )
  if (fencedMatch) {
    content = fencedMatch[1].trim()
  }

  // First split by horizontal rules (--- or ***) on their own lines
  const rawChunks = content
    .split(/\r?\n\s*(?:---+|\*\*\*+)\s*\r?\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)

  // Also split any chunk that contains multiple top-level "# Title" headings
  const blocks = []
  for (const chunk of rawChunks) {
    const lines = chunk.split(/\r?\n/)
    let current = []
    let seenTitle = false

    for (const line of lines) {
      if (/^#\s+\S/.test(line)) {
        if (seenTitle && current.length > 0) {
          blocks.push(current.join('\n').trim())
          current = [line]
        } else {
          seenTitle = true
          current.push(line)
        }
      } else {
        current.push(line)
      }
    }

    if (current.length > 0) {
      const joined = current.join('\n').trim()
      if (joined) blocks.push(joined)
    }
  }

  return blocks
}

function parseSingleRecipeBlock(block, index) {
  const lines = block.split(/\r?\n/)

  const recipe = {
    localId: `import-${index}-${Math.random().toString(36).slice(2, 8)}`,
    selected: true,
    title: '',
    category: RECIPE_CATEGORIES[0],
    image_url: '',
    servings: '2',
    prep_time_min: '',
    kcal_per_serving: '',
    protein_g: '',
    carbs_g: '',
    fat_g: '',
    ai_nutrition_note: '',
    tips: '',
    ingredients: [],
    steps: [],
  }

  let currentSection = 'meta'
  const tipsLines = []
  const nutritionNoteLines = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    // Top-level heading = recipe title
    const h1Match = line.match(/^#\s+(.+)$/)
    if (h1Match && !recipe.title) {
      recipe.title = h1Match[1].replace(/\*\*/g, '').trim()
      continue
    }

    // Section headings (## or ### or bold standalone section label)
    const sectionHeading =
      line.match(/^#{2,3}\s+(.+)$/) ||
      line.match(/^\*\*(Ingredientes|Pasos|Preparaci[oó]n|Instrucciones|Consejos|Tips|Nota nutricional)\*\*:?$/i)

    if (sectionHeading) {
      const sectionKey = normalizeKey(sectionHeading[1])
      if (sectionKey.includes('ingrediente')) {
        currentSection = 'ingredients'
        continue
      }
      if (
        sectionKey.includes('paso') ||
        sectionKey.includes('preparacion') ||
        sectionKey.includes('instruccion') ||
        sectionKey.includes('procedimiento')
      ) {
        currentSection = 'steps'
        continue
      }
      if (
        sectionKey.includes('consejo') ||
        sectionKey.includes('tip') ||
        sectionKey === 'notas'
      ) {
        currentSection = 'tips'
        continue
      }
      if (sectionKey.includes('nutricion') || sectionKey.includes('macro')) {
        currentSection = 'nutrition'
        continue
      }
      // If an H2 appears before any title was found, treat it as the recipe title
      if (!recipe.title && /^##\s+/.test(line)) {
        recipe.title = sectionHeading[1].replace(/\*\*/g, '').trim()
        continue
      }
    }

    // Standalone markdown image anywhere in meta/header
    if (/^!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i.test(line)) {
      const url = extractImageUrl(line)
      if (url && !recipe.image_url) {
        recipe.image_url = url
      }
      continue
    }

    // Metadata key-value lines (allowed in meta or nutrition section)
    if (currentSection === 'meta' || currentSection === 'nutrition') {
      const metaMatch = line.match(
        /^(?:[-*+•]\s*)?(?:\*\*)?([^:*]+?)(?:\*\*)?\s*:\s*(?:\*\*)?(.*)$/,
      )

      if (metaMatch) {
        const key = normalizeKey(metaMatch[1])
        const val = metaMatch[2].replace(/^\*\*/, '').replace(/\*\*$/, '').trim()

        if (key === 'titulo' || key === 'nombre' || key === 'receta') {
          if (val) recipe.title = val
          continue
        }
        if (key.includes('categoria') || key.includes('tipo')) {
          recipe.category = mapCategory(val)
          continue
        }
        if (key.includes('porcion') || key.includes('racion') || key === 'servings') {
          const parsed = parseNumericValue(val)
          if (parsed !== null && parsed >= 1) {
            recipe.servings = String(Math.round(parsed))
          }
          continue
        }
        if (key.includes('tiempo') || key === 'prep' || key.includes('duracion')) {
          recipe.prep_time_min = parsePrepTimeMinutes(val)
          continue
        }
        if (key.includes('imagen') || key.includes('foto') || key.includes('image')) {
          const url = extractImageUrl(val)
          if (url) recipe.image_url = url
          continue
        }
        if (key.includes('kcal') || key.includes('caloria')) {
          const parsed = parseNumericValue(val)
          if (parsed !== null) recipe.kcal_per_serving = String(Math.round(parsed))
          continue
        }
        if (key.includes('protei')) {
          const parsed = parseNumericValue(val)
          if (parsed !== null) recipe.protein_g = String(parsed)
          continue
        }
        if (key.includes('carbo')) {
          const parsed = parseNumericValue(val)
          if (parsed !== null) recipe.carbs_g = String(parsed)
          continue
        }
        if (key.includes('grasa') || key === 'fat') {
          const parsed = parseNumericValue(val)
          if (parsed !== null) recipe.fat_g = String(parsed)
          continue
        }
        if (key.includes('nota nutricional') || key.includes('nota ia') || key === 'nutricion') {
          if (val) nutritionNoteLines.push(val)
          continue
        }
        if (key.includes('consejo') || key.includes('tip')) {
          if (val) tipsLines.push(val)
          continue
        }
      }

      if (currentSection === 'nutrition') {
        nutritionNoteLines.push(line.replace(/^[-*+•]\s*/, ''))
      }
      continue
    }

    if (currentSection === 'ingredients') {
      const parsedIng = parseIngredientLine(line)
      if (parsedIng && parsedIng.name) {
        recipe.ingredients.push(parsedIng)
      }
      continue
    }

    if (currentSection === 'steps') {
      const cleanStep = line
        .replace(/^\s*(?:\d+[.)]|[-*+•])\s*/, '')
        .trim()
      if (cleanStep) {
        recipe.steps.push(cleanStep)
      }
      continue
    }

    if (currentSection === 'tips') {
      tipsLines.push(line.replace(/^[-*+•]\s*/, ''))
    }
  }

  recipe.tips = tipsLines.join('\n').trim()
  recipe.ai_nutrition_note = nutritionNoteLines.join('\n').trim()

  // Ignore empty/non-recipe preamble blocks
  const hasMeaningfulContent =
    recipe.title || recipe.ingredients.length > 0 || recipe.steps.length > 0

  if (!hasMeaningfulContent) return null

  if (!recipe.title) {
    recipe.title = `Receta importada ${index + 1}`
  }

  return recipe
}

/**
 * Parses a Markdown string (single or multi-recipe) into an array of recipe objects
 * ready for preview and import into Supabase.
 */
export function parseMarkdownRecipes(markdown) {
  const blocks = splitMarkdownIntoRecipeBlocks(markdown)
  const recipes = []

  blocks.forEach((block, idx) => {
    const parsed = parseSingleRecipeBlock(block, idx)
    if (parsed) recipes.push(parsed)
  })

  return recipes
}
