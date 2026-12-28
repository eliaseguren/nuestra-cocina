import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ChefHat, Loader2, LogOut, RefreshCw } from 'lucide-react'
import Header from './components/Header'
import HomeView from './components/HomeView'
import ImportRecipesModal from './components/ImportRecipesModal'
import LoginScreen from './components/LoginScreen'
import RecipeDetailView from './components/RecipeDetailView'
import RecipeFormModal from './components/RecipeFormModal'
import ShoppingListView from './components/ShoppingListView'
import Toast from './components/Toast'
import { isSupabaseConfigured, supabase } from './lib/supabaseClient'
import {
  addShoppingItem,
  addShoppingItems,
  calculateMacros,
  clearCheckedShoppingItems,
  createRecipe,
  deleteRecipe,
  deleteShoppingItem,
  getRecipes,
  getShoppingList,
  getUserHouseholdProfile,
  toggleShoppingItem,
  updateRecipe,
} from './services/recipesService'
import { normalizeRecipeTitle } from './utils/markdownRecipeParser'

export default function App() {
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)

  const [profile, setProfile] = useState(null)
  const [householdError, setHouseholdError] = useState('')
  const [dataLoading, setDataLoading] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)

  const [recipes, setRecipes] = useState([])
  const [shoppingList, setShoppingList] = useState([])

  const [activeView, setActiveView] = useState('home') // 'home' | 'detail' | 'shopping'
  const [selectedRecipeId, setSelectedRecipeId] = useState(null)
  const [formModalState, setFormModalState] = useState({
    open: false,
    recipe: null,
  })
  const [importModalOpen, setImportModalOpen] = useState(false)

  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToast({ message, type })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 3600)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Keep Supabase auth session synced and persistent
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined

    let active = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session ?? null)
        setAuthReady(true)
      })
      .catch(() => {
        if (!active) return
        setSession(null)
        setAuthReady(true)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession ?? null)
      if (!nextSession) {
        setProfile(null)
        setRecipes([])
        setShoppingList([])
        setSelectedRecipeId(null)
        setActiveView('home')
        setHouseholdError('')
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) return undefined

    let cancelled = false

    Promise.resolve()
      .then(async () => {
        if (cancelled) return
        setDataLoading(true)
        setHouseholdError('')

        const householdProfile = await getUserHouseholdProfile(userId)
        if (cancelled) return
        setProfile(householdProfile)

        const [recipesData, shoppingData] = await Promise.all([
          getRecipes(householdProfile.householdId),
          getShoppingList(householdProfile.householdId),
        ])
        if (cancelled) return

        setRecipes(recipesData)
        setShoppingList(shoppingData)
      })
      .catch((err) => {
        if (cancelled) return
        setHouseholdError(
          err?.message || 'No pudimos cargar los datos de tu hogar.',
        )
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [session?.user?.id, reloadTick])

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || null,
    [recipes, selectedRecipeId],
  )

  const pendingShoppingCount = useMemo(
    () => shoppingList.filter((item) => !item.is_checked).length,
    [shoppingList],
  )

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      showToast('No se pudo cerrar la sesión.', 'error')
    }
  }

  function handleSelectRecipe(recipe) {
    setSelectedRecipeId(recipe.id)
    setActiveView('detail')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleOpenNewRecipe() {
    setFormModalState({ open: true, recipe: null })
  }

  function handleOpenEditRecipe(recipe) {
    setFormModalState({ open: true, recipe })
  }

  async function handleSaveRecipe(payload, editingRecipeId) {
    if (!profile?.householdId) {
      throw new Error('No se encontró el hogar del usuario.')
    }

    if (editingRecipeId) {
      const updated = await updateRecipe(editingRecipeId, payload)
      setRecipes((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r)),
      )
      setFormModalState({ open: false, recipe: null })
      showToast('Receta actualizada con éxito.')
    } else {
      const created = await createRecipe(payload, {
        householdId: profile.householdId,
        userId: session.user.id,
      })
      setRecipes((prev) => [created, ...prev])
      setFormModalState({ open: false, recipe: null })
      setSelectedRecipeId(created.id)
      setActiveView('detail')
      showToast('¡Receta agregada a Nuestra Cocina!')
    }
  }

  async function handleImportRecipes(
    recipesToImport,
    { autoCalculateMacros = false, onProgress } = {},
  ) {
    if (!profile?.householdId) {
      throw new Error('No se encontró el hogar del usuario.')
    }

    const existingByNorm = new Map()
    for (const r of recipes) {
      const norm = normalizeRecipeTitle(r.title)
      if (norm && !existingByNorm.has(norm)) {
        existingByNorm.set(norm, r)
      }
    }

    const createdList = []
    const updatedMap = new Map()
    let skippedDuplicates = 0
    let macroErrorCount = 0
    let lastMacroError = ''

    for (let i = 0; i < recipesToImport.length; i += 1) {
      const rec = recipesToImport[i]
      onProgress?.({
        current: i + 1,
        total: recipesToImport.length,
        title: rec.title,
      })

      const normTitle = normalizeRecipeTitle(rec.title)
      const existingMatch = normTitle ? existingByNorm.get(normTitle) : null

      // Defense-in-depth: never create a duplicate row if the title already exists
      if (existingMatch && rec.duplicateAction !== 'update') {
        skippedDuplicates += 1
        continue
      }

      let payload = {
        title: rec.title,
        category: rec.category,
        image_url: rec.image_url,
        servings: rec.servings || 2,
        prep_time_min: rec.prep_time_min,
        tips: rec.tips,
        kcal_per_serving: rec.kcal_per_serving,
        protein_g: rec.protein_g,
        carbs_g: rec.carbs_g,
        fat_g: rec.fat_g,
        ai_nutrition_note: rec.ai_nutrition_note,
        ingredients: rec.ingredients || [],
        steps: rec.steps || [],
      }

      if (
        autoCalculateMacros &&
        !payload.kcal_per_serving &&
        payload.ingredients.length > 0
      ) {
        try {
          const macros = await calculateMacros({
            title: payload.title,
            servings: payload.servings,
            ingredients: payload.ingredients,
          })
          payload = {
            ...payload,
            kcal_per_serving: macros.kcal_per_serving ?? payload.kcal_per_serving,
            protein_g: macros.protein_g ?? payload.protein_g,
            carbs_g: macros.carbs_g ?? payload.carbs_g,
            fat_g: macros.fat_g ?? payload.fat_g,
            ai_nutrition_note:
              macros.ai_nutrition_note || payload.ai_nutrition_note,
          }
        } catch (err) {
          macroErrorCount += 1
          lastMacroError = err?.message || 'Error en macro-agent'
        }
      }

      if (existingMatch && rec.duplicateAction === 'update') {
        const updated = await updateRecipe(existingMatch.id, payload)
        updatedMap.set(updated.id, updated)
        if (normTitle) existingByNorm.set(normTitle, updated)
      } else {
        const created = await createRecipe(payload, {
          householdId: profile.householdId,
          userId: session.user.id,
        })
        createdList.push(created)
        if (normTitle) existingByNorm.set(normTitle, created)
      }
    }

    setRecipes((prev) => {
      const merged = prev.map((r) => updatedMap.get(r.id) || r)
      return [...createdList.reverse(), ...merged]
    })

    const parts = []
    if (createdList.length > 0) {
      parts.push(
        `${createdList.length} ${
          createdList.length === 1 ? 'receta importada' : 'recetas importadas'
        }`,
      )
    }
    if (updatedMap.size > 0) {
      parts.push(
        `${updatedMap.size} ${
          updatedMap.size === 1 ? 'actualizada' : 'actualizadas'
        }`,
      )
    }
    if (skippedDuplicates > 0) {
      parts.push(
        `${skippedDuplicates} ${
          skippedDuplicates === 1 ? 'repetida omitida' : 'repetidas omitidas'
        }`,
      )
    }

    if (macroErrorCount > 0) {
      showToast(
        `${parts.join(' · ')}. No se pudieron calcular macros en ${macroErrorCount}: ${lastMacroError}`,
        'error',
      )
    } else {
      showToast(
        parts.length > 0
          ? `${parts.join(' · ')}.`
          : 'No se importaron recetas nuevas (ya existían todas).',
      )
    }
  }

  async function handleCalculateRecipeMacros(recipe) {
    try {
      const macros = await calculateMacros({
        title: recipe.title,
        servings: recipe.servings,
        ingredients: recipe.ingredients || [],
      })

      const updated = await updateRecipe(recipe.id, {
        ...recipe,
        kcal_per_serving: macros.kcal_per_serving ?? recipe.kcal_per_serving,
        protein_g: macros.protein_g ?? recipe.protein_g,
        carbs_g: macros.carbs_g ?? recipe.carbs_g,
        fat_g: macros.fat_g ?? recipe.fat_g,
        ai_nutrition_note: macros.ai_nutrition_note || recipe.ai_nutrition_note,
      })

      setRecipes((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r)),
      )
      showToast('Macros calculados y guardados con IA.')
    } catch (err) {
      showToast(
        err?.message || 'No se pudieron calcular los macros con IA.',
        'error',
      )
    }
  }

  async function handleDeleteRecipe(recipeId) {
    try {
      await deleteRecipe(recipeId)
      setRecipes((prev) => prev.filter((r) => r.id !== recipeId))
      setShoppingList((prev) =>
        prev.map((item) =>
          item.recipe_id === recipeId ? { ...item, recipe_id: null } : item,
        ),
      )
      setSelectedRecipeId(null)
      setActiveView('home')
      showToast('Receta eliminada.')
    } catch (err) {
      showToast(err?.message || 'No se pudo eliminar la receta.', 'error')
    }
  }

  async function handleAddShoppingItem({ item_name, quantity }) {
    try {
      const created = await addShoppingItem({
        householdId: profile.householdId,
        item_name,
        quantity,
      })
      setShoppingList((prev) => [created, ...prev])
    } catch (err) {
      showToast(err?.message || 'No se pudo agregar a la lista.', 'error')
      throw err
    }
  }

  async function handleSendRecipeToShoppingList(items, recipeTitle) {
    try {
      const inserted = await addShoppingItems(items, profile.householdId)
      setShoppingList((prev) => [...inserted, ...prev])
      showToast(
        `${inserted.length} ${
          inserted.length === 1 ? 'ingrediente sumado' : 'ingredientes sumados'
        } desde "${recipeTitle}".`,
      )
    } catch (err) {
      showToast(
        err?.message || 'No se pudieron enviar los ingredientes a compras.',
        'error',
      )
    }
  }

  async function handleToggleShoppingItem(itemId, nextChecked) {
    // Optimistic update for responsive mobile tapping
    setShoppingList((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, is_checked: nextChecked } : item,
      ),
    )

    try {
      await toggleShoppingItem(itemId, nextChecked)
    } catch (err) {
      setShoppingList((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, is_checked: !nextChecked } : item,
        ),
      )
      showToast(err?.message || 'No se pudo actualizar el producto.', 'error')
    }
  }

  async function handleDeleteShoppingItem(itemId) {
    const previous = shoppingList
    setShoppingList((prev) => prev.filter((item) => item.id !== itemId))

    try {
      await deleteShoppingItem(itemId)
    } catch (err) {
      setShoppingList(previous)
      showToast(err?.message || 'No se pudo borrar el producto.', 'error')
    }
  }

  async function handleClearCheckedShoppingItems() {
    const previous = shoppingList
    setShoppingList((prev) => prev.filter((item) => !item.is_checked))

    try {
      await clearCheckedShoppingItems(profile.householdId)
      showToast('Productos comprados eliminados de la lista.')
    } catch (err) {
      setShoppingList(previous)
      showToast(err?.message || 'No se pudieron limpiar los comprados.', 'error')
    }
  }

  // Initial auth loading screen
  if (!authReady) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-stone-50 text-stone-500">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-sm">
          <ChefHat size={24} />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Loader2 size={16} className="animate-spin text-amber-600" />
          <span>Preparando Nuestra Cocina...</span>
        </div>
      </div>
    )
  }

  // Unauthenticated -> Login screen
  if (!session) {
    return <LoginScreen />
  }

  // Authenticated, but household lookup failed
  if (householdError && !profile) {
    return (
      <div className="kitchen-surface flex min-h-dvh items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-stone-200/80 sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle size={24} />
          </div>
          <h1 className="font-display text-xl font-semibold text-stone-900">
            No pudimos cargar tu hogar
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            {householdError}
          </p>
          <div className="mt-6 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
            >
              <RefreshCw size={15} />
              Reintentar
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-200"
            >
              <LogOut size={15} />
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <Header
        householdName={profile?.householdName}
        displayName={profile?.displayName}
        pendingShoppingCount={pendingShoppingCount}
        activeView={activeView}
        onGoHome={() => {
          setActiveView('home')
          setSelectedRecipeId(null)
        }}
        onOpenShoppingList={() => {
          setActiveView('shopping')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        onNewRecipe={handleOpenNewRecipe}
        onSignOut={handleSignOut}
      />

      {activeView === 'shopping' ? (
        <ShoppingListView
          items={shoppingList}
          recipes={recipes}
          loading={dataLoading}
          onBack={() => setActiveView('home')}
          onAddItem={handleAddShoppingItem}
          onToggleItem={handleToggleShoppingItem}
          onDeleteItem={handleDeleteShoppingItem}
          onClearChecked={handleClearCheckedShoppingItems}
          onOpenRecipe={handleSelectRecipe}
        />
      ) : activeView === 'detail' && selectedRecipe ? (
        <RecipeDetailView
          key={selectedRecipe.id}
          recipe={selectedRecipe}
          onBack={() => {
            setActiveView('home')
            setSelectedRecipeId(null)
          }}
          onEdit={handleOpenEditRecipe}
          onDelete={handleDeleteRecipe}
          onSendToShoppingList={handleSendRecipeToShoppingList}
          onCalculateMacros={handleCalculateRecipeMacros}
        />
      ) : (
        <HomeView
          recipes={recipes}
          loading={dataLoading}
          pendingShoppingCount={pendingShoppingCount}
          onSelectRecipe={handleSelectRecipe}
          onNewRecipe={handleOpenNewRecipe}
          onOpenImport={() => setImportModalOpen(true)}
          onOpenShoppingList={() => setActiveView('shopping')}
        />
      )}

      {formModalState.open && (
        <RecipeFormModal
          recipe={formModalState.recipe}
          onClose={() => setFormModalState({ open: false, recipe: null })}
          onSave={handleSaveRecipe}
        />
      )}

      {importModalOpen && (
        <ImportRecipesModal
          existingRecipes={recipes}
          onClose={() => setImportModalOpen(false)}
          onImportRecipes={handleImportRecipes}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
