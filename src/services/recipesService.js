import { supabase } from '../lib/supabaseClient'

function toNullableInt(value) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? null : parsed
}

function toNullableNumber(value) {
  if (value === '' || value === null || value === undefined) return null
  const normalized = typeof value === 'string' ? value.replace(',', '.') : value
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function normalizeSteps(steps) {
  if (!Array.isArray(steps)) return []
  return steps
    .map((step) => (typeof step === 'string' ? step.trim() : ''))
    .filter(Boolean)
}

function normalizeRecipe(recipe) {
  if (!recipe) return null
  const sortedIngredients = Array.isArray(recipe.ingredients)
    ? [...recipe.ingredients].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    : []

  return {
    ...recipe,
    steps: normalizeSteps(recipe.steps),
    ingredients: sortedIngredients,
  }
}

/**
 * Resolves the logged-in user's household membership details (household_id, display_name, household_name).
 */
export async function getUserHouseholdProfile(explicitUserId = null) {
  let userId = explicitUserId

  if (!userId) {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) throw userError
    if (!user) throw new Error('No hay una sesión activa.')
    userId = user.id
  }

  const { data: membership, error: membershipError } = await supabase
    .from('household_members')
    .select('household_id, display_name')
    .eq('user_id', userId)
    .maybeSingle()

  if (membershipError) throw membershipError
  if (!membership?.household_id) {
    throw new Error(
      'Tu usuario todavía no está asignado a un hogar en household_members.',
    )
  }

  let householdName = 'Nuestra Cocina'
  const { data: household } = await supabase
    .from('households')
    .select('id, name')
    .eq('id', membership.household_id)
    .maybeSingle()

  if (household?.name) {
    householdName = household.name
  }

  return {
    userId,
    householdId: membership.household_id,
    displayName: membership.display_name || '',
    householdName,
  }
}

/**
 * Returns the household_id of the currently logged-in user.
 */
export async function getUserHouseholdId(explicitUserId = null) {
  const profile = await getUserHouseholdProfile(explicitUserId)
  return profile.householdId
}

/**
 * Lists all recipes for the household along with their ingredients ordered by sort_order.
 */
export async function getRecipes(householdId = null) {
  const targetHouseholdId = householdId || (await getUserHouseholdId())

  const { data, error } = await supabase
    .from('recipes')
    .select(
      `
        id,
        household_id,
        created_by,
        title,
        category,
        image_url,
        servings,
        prep_time_min,
        steps,
        tips,
        kcal_per_serving,
        protein_g,
        carbs_g,
        fat_g,
        ai_nutrition_note,
        created_at,
        updated_at,
        ingredients (
          id,
          recipe_id,
          name,
          quantity,
          unit,
          sort_order
        )
      `,
    )
    .eq('household_id', targetHouseholdId)
    .order('created_at', { ascending: false })
    .order('sort_order', { referencedTable: 'ingredients', ascending: true })

  if (error) throw error
  return (data || []).map(normalizeRecipe)
}

/**
 * Fetches a single recipe by ID with its ingredients ordered by sort_order.
 */
export async function getRecipeById(recipeId) {
  const { data, error } = await supabase
    .from('recipes')
    .select(
      `
        *,
        ingredients (
          id,
          recipe_id,
          name,
          quantity,
          unit,
          sort_order
        )
      `,
    )
    .eq('id', recipeId)
    .order('sort_order', { referencedTable: 'ingredients', ascending: true })
    .single()

  if (error) throw error
  return normalizeRecipe(data)
}

/**
 * Creates a recipe and its ordered ingredients.
 */
export async function createRecipe(recipeInput, options = {}) {
  let householdId = options.householdId || recipeInput.household_id
  let userId = options.userId || recipeInput.created_by

  if (!householdId || !userId) {
    const profile = await getUserHouseholdProfile()
    householdId = householdId || profile.householdId
    userId = userId || profile.userId
  }

  const recipePayload = {
    household_id: householdId,
    created_by: userId,
    title: recipeInput.title?.trim(),
    category: recipeInput.category?.trim() || 'Almuerzo / Cena',
    image_url: recipeInput.image_url?.trim() || null,
    servings: toNullableInt(recipeInput.servings) ?? 2,
    prep_time_min: toNullableInt(recipeInput.prep_time_min),
    steps: normalizeSteps(recipeInput.steps),
    tips: recipeInput.tips?.trim() || null,
    kcal_per_serving: toNullableInt(recipeInput.kcal_per_serving),
    protein_g: toNullableNumber(recipeInput.protein_g),
    carbs_g: toNullableNumber(recipeInput.carbs_g),
    fat_g: toNullableNumber(recipeInput.fat_g),
    ai_nutrition_note: recipeInput.ai_nutrition_note?.trim() || null,
  }

  const { data: createdRecipe, error: recipeError } = await supabase
    .from('recipes')
    .insert(recipePayload)
    .select()
    .single()

  if (recipeError) throw recipeError

  const cleanedIngredients = (recipeInput.ingredients || [])
    .map((ing) => ({
      name: ing.name?.trim() || '',
      quantity: toNullableNumber(ing.quantity),
      unit: ing.unit?.trim() || '',
    }))
    .filter((ing) => ing.name.length > 0)
    .map((ing, index) => ({
      recipe_id: createdRecipe.id,
      name: ing.name,
      quantity: ing.quantity,
      unit: ing.unit || null,
      sort_order: index,
    }))

  let insertedIngredients = []
  if (cleanedIngredients.length > 0) {
    const { data: ingData, error: ingError } = await supabase
      .from('ingredients')
      .insert(cleanedIngredients)
      .select()
      .order('sort_order', { ascending: true })

    if (ingError) throw ingError
    insertedIngredients = ingData || []
  }

  return normalizeRecipe({
    ...createdRecipe,
    ingredients: insertedIngredients,
  })
}

/**
 * Updates a recipe and replaces its ingredients preserving sort_order.
 */
export async function updateRecipe(recipeId, recipeInput) {
  const recipePayload = {
    title: recipeInput.title?.trim(),
    category: recipeInput.category?.trim() || 'Almuerzo / Cena',
    image_url: recipeInput.image_url?.trim() || null,
    servings: toNullableInt(recipeInput.servings) ?? 2,
    prep_time_min: toNullableInt(recipeInput.prep_time_min),
    steps: normalizeSteps(recipeInput.steps),
    tips: recipeInput.tips?.trim() || null,
    kcal_per_serving: toNullableInt(recipeInput.kcal_per_serving),
    protein_g: toNullableNumber(recipeInput.protein_g),
    carbs_g: toNullableNumber(recipeInput.carbs_g),
    fat_g: toNullableNumber(recipeInput.fat_g),
    ai_nutrition_note: recipeInput.ai_nutrition_note?.trim() || null,
    updated_at: new Date().toISOString(),
  }

  const { data: updatedRecipe, error: recipeError } = await supabase
    .from('recipes')
    .update(recipePayload)
    .eq('id', recipeId)
    .select()
    .single()

  if (recipeError) throw recipeError

  // Replace ingredients to cleanly handle additions, edits, deletions, and reordering
  const { error: deleteIngError } = await supabase
    .from('ingredients')
    .delete()
    .eq('recipe_id', recipeId)

  if (deleteIngError) throw deleteIngError

  const cleanedIngredients = (recipeInput.ingredients || [])
    .map((ing) => ({
      name: ing.name?.trim() || '',
      quantity: toNullableNumber(ing.quantity),
      unit: ing.unit?.trim() || '',
    }))
    .filter((ing) => ing.name.length > 0)
    .map((ing, index) => ({
      recipe_id: recipeId,
      name: ing.name,
      quantity: ing.quantity,
      unit: ing.unit || null,
      sort_order: index,
    }))

  let insertedIngredients = []
  if (cleanedIngredients.length > 0) {
    const { data: ingData, error: ingError } = await supabase
      .from('ingredients')
      .insert(cleanedIngredients)
      .select()
      .order('sort_order', { ascending: true })

    if (ingError) throw ingError
    insertedIngredients = ingData || []
  }

  return normalizeRecipe({
    ...updatedRecipe,
    ingredients: insertedIngredients,
  })
}

/**
 * Deletes a recipe (and clears its ingredients and shopping_list references cleanly).
 */
export async function deleteRecipe(recipeId) {
  // Detach any shopping list entries referencing this recipe to avoid FK issues
  await supabase
    .from('shopping_list')
    .update({ recipe_id: null })
    .eq('recipe_id', recipeId)

  const { error: ingError } = await supabase
    .from('ingredients')
    .delete()
    .eq('recipe_id', recipeId)

  if (ingError) throw ingError

  const { error: recipeError } = await supabase
    .from('recipes')
    .delete()
    .eq('id', recipeId)

  if (recipeError) throw recipeError
  return true
}

/**
 * Invokes the Supabase Edge Function `macro-agent`.
 */
export async function calculateMacros({ title, servings, ingredients }) {
  const formattedIngredients = (ingredients || [])
    .filter((ing) => ing?.name?.trim())
    .map((ing) => ({
      name: ing.name.trim(),
      quantity: toNullableNumber(ing.quantity),
      unit: ing.unit?.trim() || '',
    }))

  const { data, error } = await supabase.functions.invoke('macro-agent', {
    body: {
      title: title?.trim() || 'Receta sin título',
      servings: toNullableInt(servings) ?? 1,
      ingredients: formattedIngredients,
    },
  })

  if (error) {
    let detailedMessage = error.message
    if (error.context && typeof error.context.json === 'function') {
      try {
        const errBody = await error.context.json()
        if (errBody?.error || errBody?.message) {
          detailedMessage = errBody.error || errBody.message
        }
      } catch {
        // Keep default Supabase error message if body isn't JSON
      }
    }
    throw new Error(
      detailedMessage || 'No se pudieron calcular los macros con IA.',
    )
  }

  const parsedData =
    typeof data === 'string'
      ? (() => {
          try {
            return JSON.parse(data)
          } catch {
            return null
          }
        })()
      : data

  if (!parsedData || typeof parsedData !== 'object') {
    throw new Error('La función macro-agent devolvió una respuesta vacía.')
  }

  return {
    kcal_per_serving: toNullableInt(parsedData.kcal_per_serving),
    protein_g: toNullableNumber(parsedData.protein_g),
    carbs_g: toNullableNumber(parsedData.carbs_g),
    fat_g: toNullableNumber(parsedData.fat_g),
    ai_nutrition_note:
      typeof parsedData.ai_nutrition_note === 'string'
        ? parsedData.ai_nutrition_note
        : '',
  }
}

/* ===========================
 * Shopping List Operations
 * =========================== */

export async function getShoppingList(householdId = null) {
  const targetHouseholdId = householdId || (await getUserHouseholdId())

  const { data, error } = await supabase
    .from('shopping_list')
    .select('id, household_id, item_name, quantity, is_checked, recipe_id')
    .eq('household_id', targetHouseholdId)
    .order('is_checked', { ascending: true })
    .order('id', { ascending: false })

  if (error) throw error
  return data || []
}

export async function addShoppingItem({
  householdId = null,
  item_name,
  quantity = '',
  recipe_id = null,
}) {
  const targetHouseholdId = householdId || (await getUserHouseholdId())

  const { data, error } = await supabase
    .from('shopping_list')
    .insert({
      household_id: targetHouseholdId,
      item_name: item_name.trim(),
      quantity: quantity ? String(quantity).trim() : null,
      is_checked: false,
      recipe_id: recipe_id || null,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function addShoppingItems(items, householdId = null) {
  const targetHouseholdId = householdId || (await getUserHouseholdId())

  const rows = (items || [])
    .filter((item) => item?.item_name?.trim())
    .map((item) => ({
      household_id: targetHouseholdId,
      item_name: item.item_name.trim(),
      quantity: item.quantity ? String(item.quantity).trim() : null,
      is_checked: false,
      recipe_id: item.recipe_id || null,
    }))

  if (rows.length === 0) return []

  const { data, error } = await supabase
    .from('shopping_list')
    .insert(rows)
    .select()

  if (error) throw error
  return data || []
}

export async function toggleShoppingItem(itemId, isChecked) {
  const { data, error } = await supabase
    .from('shopping_list')
    .update({ is_checked: Boolean(isChecked) })
    .eq('id', itemId)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteShoppingItem(itemId) {
  const { error } = await supabase
    .from('shopping_list')
    .delete()
    .eq('id', itemId)

  if (error) throw error
  return true
}

export async function clearCheckedShoppingItems(householdId = null) {
  const targetHouseholdId = householdId || (await getUserHouseholdId())

  const { error } = await supabase
    .from('shopping_list')
    .delete()
    .eq('household_id', targetHouseholdId)
    .eq('is_checked', true)

  if (error) throw error
  return true
}
