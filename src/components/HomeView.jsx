import { useMemo, useState } from 'react'
import {
  BookOpen,
  Plus,
  Search,
  ShoppingBasket,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { FILTER_CATEGORIES } from '../constants/recipes'
import RecipeCard from './RecipeCard'

function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export default function HomeView({
  recipes,
  loading,
  pendingShoppingCount,
  onSelectRecipe,
  onNewRecipe,
  onOpenImport,
  onOpenShoppingList,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('Todas')

  const filteredRecipes = useMemo(() => {
    const query = normalizeText(searchQuery.trim())

    return recipes.filter((recipe) => {
      const matchesCategory =
        selectedCategory === 'Todas' || recipe.category === selectedCategory

      if (!matchesCategory) return false
      if (!query) return true

      const inTitle = normalizeText(recipe.title).includes(query)
      if (inTitle) return true

      const inIngredients = (recipe.ingredients || []).some((ing) =>
        normalizeText(ing.name).includes(query),
      )
      return inIngredients
    })
  }, [recipes, searchQuery, selectedCategory])

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'Todas'

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      {/* Intro + quick actions */}
      <section className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Nuestras recetas
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {recipes.length === 0
              ? 'Empecemos a guardar nuestros platos favoritos.'
              : `${recipes.length} ${
                  recipes.length === 1 ? 'receta guardada' : 'recetas guardadas'
                } listas para cocinar.`}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            id="home-desktop-import-md"
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 shadow-xs ring-1 ring-stone-200/90 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <Upload size={16} className="text-amber-700" />
            Importar .md
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:hidden">
          <button
            id="home-mobile-new-recipe"
            type="button"
            onClick={onNewRecipe}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-amber-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
          >
            <Plus size={17} strokeWidth={2.4} />
            Nueva
          </button>
          <button
            id="home-mobile-import-md"
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-100"
          >
            <Upload size={15} className="text-amber-700" />
            Importar .md
          </button>
          <button
            id="home-mobile-shopping-list"
            type="button"
            onClick={onOpenShoppingList}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-100"
          >
            <ShoppingBasket size={16} className="text-amber-700" />
            Compras
            {pendingShoppingCount > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                {pendingShoppingCount}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Search + Category filter */}
      <section aria-label="Buscar y filtrar recetas" className="mb-7 space-y-3.5">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone-400"
          />
          <input
            id="recipe-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por receta o ingrediente (ej. pollo, palta, avena)..."
            className="w-full rounded-2xl border border-stone-200/90 bg-white py-3.5 pr-11 pl-11 text-sm text-stone-900 shadow-xs placeholder:text-stone-400 transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {FILTER_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category
            return (
              <button
                key={category}
                id={`category-filter-${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? 'bg-stone-900 text-stone-50 shadow-xs'
                    : 'bg-white text-stone-600 ring-1 ring-stone-200/90 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>
      </section>

      {/* Loading skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200/70"
            >
              <div className="aspect-[16/10] animate-pulse bg-stone-200/70" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 animate-pulse rounded-lg bg-stone-200/80" />
                <div className="h-4 w-1/2 animate-pulse rounded-lg bg-stone-100" />
                <div className="h-12 w-full animate-pulse rounded-2xl bg-stone-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredRecipes.length > 0 ? (
        <section
          aria-label="Listado de recetas"
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filteredRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onSelect={onSelectRecipe}
            />
          ))}
        </section>
      ) : recipes.length === 0 ? (
        <section className="mx-auto mt-10 max-w-md rounded-3xl bg-white p-8 text-center shadow-xs ring-1 ring-stone-200/80">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200/70">
            <BookOpen size={26} strokeWidth={1.7} />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">
            El recetario está vacío
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-500">
            Agregá la primera receta para empezar a armar el menú compartido y
            calcular macros con IA.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onNewRecipe}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
            >
              <Plus size={18} strokeWidth={2.3} />
              Crear primera receta
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-stone-100 px-5 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-200/80"
            >
              <Upload size={16} className="text-amber-700" />
              Importar desde .md
            </button>
          </div>
        </section>
      ) : (
        <section className="mx-auto mt-10 max-w-md rounded-3xl bg-white p-8 text-center shadow-xs ring-1 ring-stone-200/80">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
            <UtensilsCrossed size={22} />
          </div>
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Sin coincidencias
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">
            No encontramos recetas que coincidan con tu búsqueda o categoría.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('Todas')
              }}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-stone-50 transition hover:bg-stone-800"
            >
              Ver todas las recetas
            </button>
          )}
        </section>
      )}
    </main>
  )
}
