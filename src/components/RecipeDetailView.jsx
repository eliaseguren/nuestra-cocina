import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Flame,
  Lightbulb,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import {
  formatMacroValue,
  formatQuantity,
  formatTime,
  getCategoryAccent,
  scaleQuantity,
} from '../constants/recipes'
import RecipeImage from './RecipeImage'

export default function RecipeDetailView({
  recipe,
  onBack,
  onEdit,
  onDelete,
  onSendToShoppingList,
  onCalculateMacros,
}) {
  const baseServings = Number(recipe.servings) > 0 ? Number(recipe.servings) : 1
  const [servings, setServings] = useState(baseServings)
  const [checkedIngredients, setCheckedIngredients] = useState(() => new Set())
  const [checkedSteps, setCheckedSteps] = useState(() => new Set())
  const [sendingShopping, setSendingShopping] = useState(false)
  const [calculatingMacros, setCalculatingMacros] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const scaledIngredients = useMemo(() => {
    return (recipe.ingredients || []).map((ing, idx) => {
      const scaled = scaleQuantity(ing.quantity, baseServings, servings)
      const formattedQty = formatQuantity(scaled)
      return {
        ...ing,
        key: ing.id || `ing-${idx}`,
        scaledQuantity: scaled,
        formattedQty,
      }
    })
  }, [recipe.ingredients, baseServings, servings])

  const steps = Array.isArray(recipe.steps) ? recipe.steps : []
  const prepLabel = formatTime(recipe.prep_time_min)

  const hasMacros =
    recipe.kcal_per_serving != null ||
    recipe.protein_g != null ||
    recipe.carbs_g != null ||
    recipe.fat_g != null

  const hasChecklistProgress =
    checkedIngredients.size > 0 || checkedSteps.size > 0

  function toggleIngredient(key) {
    setCheckedIngredients((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleStep(index) {
    setCheckedSteps((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  function resetChecklists() {
    setCheckedIngredients(new Set())
    setCheckedSteps(new Set())
  }

  async function handleSendToShoppingList() {
    if (scaledIngredients.length === 0) return

    setSendingShopping(true)
    try {
      const items = scaledIngredients.map((ing) => {
        const qtyParts = [ing.formattedQty, ing.unit?.trim()]
          .filter(Boolean)
          .join(' ')
        return {
          item_name: ing.name,
          quantity: qtyParts || null,
          recipe_id: recipe.id,
        }
      })
      await onSendToShoppingList(items, recipe.title)
    } finally {
      setSendingShopping(false)
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true)
    try {
      await onDelete(recipe.id)
    } finally {
      setDeleting(false)
      setConfirmingDelete(false)
    }
  }

  return (
    <main className="mx-auto max-w-4xl animate-fade-up px-4 pt-5 pb-24 sm:px-6 sm:pt-7">
      {/* Top action bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <button
          id="detail-back-home"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
        >
          <ArrowLeft size={17} />
          Volver
        </button>

        <div className="flex items-center gap-2">
          {hasChecklistProgress && (
            <button
              id="detail-reset-checklist"
              type="button"
              onClick={resetChecklists}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-200 hover:text-stone-900"
            >
              <RotateCcw size={14} />
              Reiniciar
            </button>
          )}
          <button
            id="detail-edit-recipe"
            type="button"
            onClick={() => onEdit(recipe)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 ring-1 ring-stone-200/90 transition hover:bg-stone-100"
          >
            <Pencil size={15} />
            Editar
          </button>
          <button
            id="detail-delete-recipe"
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200/80 transition hover:bg-rose-50"
          >
            <Trash2 size={15} />
            <span className="hidden sm:inline">Eliminar</span>
          </button>
        </div>
      </div>

      {/* Hero card */}
      <article className="overflow-hidden rounded-3xl bg-white shadow-xs ring-1 ring-stone-200/80">
        <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden bg-stone-100">
          <RecipeImage
            src={recipe.image_url}
            alt={recipe.title}
            className="h-full w-full"
            iconSize={42}
            label="Nuestra Cocina"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-stone-950/65 via-stone-950/20 to-transparent" />
          <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
            {recipe.category && (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold shadow-xs ring-1 ${getCategoryAccent(
                  recipe.category,
                )}`}
              >
                {recipe.category}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-900/80 px-3 py-1 text-xs font-semibold text-amber-200 backdrop-blur-xs">
              <ChefHat size={13} />
              Modo Cocina
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-7">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            {recipe.title}
          </h1>

          {/* Meta & Interactive Servings Scaler */}
          <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200/70 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-stone-600">
              {prepLabel && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={16} className="text-amber-600" />
                  {prepLabel}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Users size={16} className="text-stone-400" />
                Receta base: {baseServings}{' '}
                {baseServings === 1 ? 'porción' : 'porciones'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                Porciones
              </span>
              <div className="inline-flex items-center gap-1 rounded-xl bg-white p-1 shadow-xs ring-1 ring-stone-200">
                <button
                  id="servings-decrease"
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  disabled={servings <= 1}
                  aria-label="Disminuir porciones"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-700 transition hover:bg-stone-100 disabled:opacity-35"
                >
                  <Minus size={16} />
                </button>
                <span
                  id="servings-current-value"
                  className="min-w-10 text-center text-base font-bold text-stone-900 tabular-nums"
                >
                  {servings}
                </span>
                <button
                  id="servings-increase"
                  type="button"
                  onClick={() => setServings((s) => Math.min(50, s + 1))}
                  aria-label="Aumentar porciones"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-700 transition hover:bg-stone-100"
                >
                  <Plus size={16} />
                </button>
              </div>
              {servings !== baseServings && (
                <button
                  type="button"
                  onClick={() => setServings(baseServings)}
                  className="text-xs font-semibold text-amber-700 hover:text-amber-800"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Macros summary strip or 1-click AI calculation */}
          {hasMacros ? (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
                  Macros por porción
                </p>
                {onCalculateMacros && scaledIngredients.length > 0 && (
                  <button
                    type="button"
                    disabled={calculatingMacros}
                    onClick={async () => {
                      setCalculatingMacros(true)
                      try {
                        await onCalculateMacros(recipe)
                      } finally {
                        setCalculatingMacros(false)
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50"
                  >
                    {calculatingMacros ? (
                      <Loader2 size={12} className="animate-spin text-amber-600" />
                    ) : (
                      <Sparkles size={12} className="text-amber-600" />
                    )}
                    {calculatingMacros ? 'Calculando...' : 'Recalcular con IA'}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl bg-amber-50/70 px-4 py-3 ring-1 ring-amber-200/70">
                  <span className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                    <Flame size={13} />
                    Calorías
                  </span>
                  <span className="mt-1 block text-xl font-bold text-stone-900 tabular-nums">
                    {recipe.kcal_per_serving ?? '—'}
                    {recipe.kcal_per_serving != null && (
                      <span className="ml-1 text-xs font-medium text-stone-500">
                        kcal
                      </span>
                    )}
                  </span>
                </div>
                <div className="rounded-2xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200/80">
                  <span className="block text-[11px] font-semibold tracking-wide text-stone-500 uppercase">
                    Proteína
                  </span>
                  <span className="mt-1 block text-xl font-bold text-stone-900 tabular-nums">
                    {formatMacroValue(recipe.protein_g)}
                  </span>
                </div>
                <div className="rounded-2xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200/80">
                  <span className="block text-[11px] font-semibold tracking-wide text-stone-500 uppercase">
                    Carbohidratos
                  </span>
                  <span className="mt-1 block text-xl font-bold text-stone-900 tabular-nums">
                    {formatMacroValue(recipe.carbs_g)}
                  </span>
                </div>
                <div className="rounded-2xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200/80">
                  <span className="block text-[11px] font-semibold tracking-wide text-stone-500 uppercase">
                    Grasas
                  </span>
                  <span className="mt-1 block text-xl font-bold text-stone-900 tabular-nums">
                    {formatMacroValue(recipe.fat_g)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            onCalculateMacros &&
            scaledIngredients.length > 0 && (
              <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-amber-50/70 p-4 ring-1 ring-amber-200/80 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-950">
                    Macros pendientes de calcular
                  </p>
                  <p className="text-xs text-amber-900/80">
                    Calculá calorías, proteína, carbohidratos y grasas por porción
                    con IA.
                  </p>
                </div>
                <button
                  id="detail-calculate-macros-button"
                  type="button"
                  disabled={calculatingMacros}
                  onClick={async () => {
                    setCalculatingMacros(true)
                    try {
                      await onCalculateMacros(recipe)
                    } finally {
                      setCalculatingMacros(false)
                    }
                  }}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-amber-200 shadow-xs transition hover:bg-stone-800 disabled:opacity-60"
                >
                  {calculatingMacros ? (
                    <>
                      <Loader2 size={14} className="animate-spin text-amber-300" />
                      <span>Calculando...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} className="text-amber-400" />
                      <span>Calcular macros con IA</span>
                    </>
                  )}
                </button>
              </div>
            )
          )}
        </div>
      </article>

      {/* Main cooking grid: Ingredients + Steps */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ingredients column */}
        <section
          aria-label="Ingredientes"
          className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-stone-200/80 sm:p-6 lg:col-span-5 lg:self-start"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-900">
                Ingredientes
              </h2>
              <p className="text-xs text-stone-500">
                {checkedIngredients.size} de {scaledIngredients.length} marcados
                {servings !== baseServings && ` · Escalado a ${servings}`}
              </p>
            </div>
          </div>

          {scaledIngredients.length > 0 ? (
            <>
              <ul className="space-y-1.5">
                {scaledIngredients.map((ing) => {
                  const isChecked = checkedIngredients.has(ing.key)
                  return (
                    <li key={ing.key}>
                      <button
                        type="button"
                        onClick={() => toggleIngredient(ing.key)}
                        className={`flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                          isChecked
                            ? 'bg-stone-100/80 text-stone-400'
                            : 'hover:bg-amber-50/50 active:bg-amber-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                            isChecked
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-stone-300 bg-white text-transparent'
                          }`}
                        >
                          <Check size={12} strokeWidth={3} />
                        </span>
                        <span
                          className={`flex-1 text-sm leading-snug ${
                            isChecked ? 'line-through' : 'text-stone-800'
                          }`}
                        >
                          {(ing.formattedQty || ing.unit) && (
                            <strong
                              className={`mr-1.5 font-semibold ${
                                isChecked ? 'text-stone-400' : 'text-stone-900'
                              }`}
                            >
                              {[ing.formattedQty, ing.unit]
                                .filter(Boolean)
                                .join(' ')}
                            </strong>
                          )}
                          {ing.name}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              <button
                id="send-ingredients-to-shopping-list"
                type="button"
                disabled={sendingShopping}
                onClick={handleSendToShoppingList}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-stone-50 shadow-xs transition hover:bg-stone-800 active:scale-[0.99] disabled:opacity-60"
              >
                {sendingShopping ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Agregando a compras...</span>
                  </>
                ) : (
                  <>
                    <ShoppingBasket size={17} className="text-amber-400" />
                    <span>
                      Mandar a Lista de Compras ({servings}{' '}
                      {servings === 1 ? 'porción' : 'porciones'})
                    </span>
                  </>
                )}
              </button>
            </>
          ) : (
            <p className="text-sm text-stone-400">
              Esta receta todavía no tiene ingredientes cargados.
            </p>
          )}
        </section>

        {/* Steps column */}
        <section
          aria-label="Preparación paso a paso"
          className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-stone-200/80 sm:p-6 lg:col-span-7"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-stone-900">
                Preparación
              </h2>
              <p className="text-xs text-stone-500">
                Tocá cada paso para ir tachándolo · {checkedSteps.size} de{' '}
                {steps.length} completados
              </p>
            </div>
          </div>

          {steps.length > 0 ? (
            <ol className="space-y-3">
              {steps.map((stepText, index) => {
                const isDone = checkedSteps.has(index)
                return (
                  <li key={index}>
                    <button
                      type="button"
                      onClick={() => toggleStep(index)}
                      className={`flex w-full items-start gap-3.5 rounded-2xl p-3.5 text-left transition ${
                        isDone
                          ? 'bg-stone-100/80 text-stone-400'
                          : 'bg-stone-50/70 ring-1 ring-stone-200/70 hover:bg-amber-50/40 hover:ring-amber-200/80'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition ${
                          isDone
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-amber-800 shadow-xs ring-1 ring-stone-200'
                        }`}
                      >
                        {isDone ? <Check size={14} strokeWidth={3} /> : index + 1}
                      </span>
                      <span
                        className={`flex-1 pt-0.5 text-sm leading-relaxed sm:text-[15px] ${
                          isDone ? 'line-through' : 'text-stone-800'
                        }`}
                      >
                        {stepText}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="text-sm text-stone-400">
              Esta receta todavía no tiene pasos cargados.
            </p>
          )}
        </section>
      </div>

      {/* Highlighted blocks: Tips & AI Nutrition Note */}
      {(recipe.tips || recipe.ai_nutrition_note) && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {recipe.tips && (
            <aside className="rounded-3xl bg-amber-50/90 p-5 ring-1 ring-amber-200/80 sm:p-6">
              <div className="mb-2.5 flex items-center gap-2 text-amber-900">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-200/70 text-amber-800">
                  <Lightbulb size={17} />
                </div>
                <h2 className="font-display text-lg font-semibold">
                  Consejos de cocina
                </h2>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-amber-950/90">
                {recipe.tips}
              </p>
            </aside>
          )}

          {recipe.ai_nutrition_note && (
            <aside className="rounded-3xl bg-stone-100/95 p-5 ring-1 ring-stone-200/90 sm:p-6">
              <div className="mb-2.5 flex items-center gap-2 text-stone-900">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-900 text-amber-300">
                  <Sparkles size={16} />
                </div>
                <h2 className="font-display text-lg font-semibold">
                  Nota nutricional IA
                </h2>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {recipe.ai_nutrition_note}
              </p>
            </aside>
          )}
        </div>
      )}

      {/* Delete confirmation dialog */}
      {confirmingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-recipe-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm animate-fade-up rounded-3xl bg-white p-6 shadow-xl ring-1 ring-stone-200">
            <h2
              id="delete-recipe-title"
              className="font-display text-xl font-semibold text-stone-900"
            >
              ¿Eliminar receta?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Se eliminará{' '}
              <strong className="font-semibold text-stone-900">
                {recipe.title}
              </strong>{' '}
              y todos sus ingredientes. Esta acción no se puede deshacer.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-100"
              >
                Cancelar
              </button>
              <button
                id="confirm-delete-recipe-button"
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting && <Loader2 size={15} className="animate-spin" />}
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
