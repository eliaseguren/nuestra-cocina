import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ChefHat, Loader2, LogOut, RefreshCw } from 'lucide-react'
import Header from './components/Header'
import HomeView from './components/HomeView'
import LoginScreen from './components/LoginScreen'
import RecipeDetailView from './components/RecipeDetailView'
import RecipeFormModal from './components/RecipeFormModal'
import ShoppingListView from './components/ShoppingListView'
import Toast from './components/Toast'
import { isSupabaseConfigured, supabase } from './lib/supabaseClient'
import {
  addShoppingItem,
  addShoppingItems,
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
        />
      ) : (
        <HomeView
          recipes={recipes}
          loading={dataLoading}
          pendingShoppingCount={pendingShoppingCount}
          onSelectRecipe={handleSelectRecipe}
          onNewRecipe={handleOpenNewRecipe}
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

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
