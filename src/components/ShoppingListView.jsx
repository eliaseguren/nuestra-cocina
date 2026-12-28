import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Loader2,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react'

export default function ShoppingListView({
  items,
  recipes,
  loading,
  onBack,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onClearChecked,
  onOpenRecipe,
}) {
  const [itemName, setItemName] = useState('')
  const [quantity, setQuantity] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [clearing, setClearing] = useState(false)

  const recipeTitleById = useMemo(() => {
    const map = new Map()
    for (const recipe of recipes) {
      map.set(recipe.id, recipe)
    }
    return map
  }, [recipes])

  const pendingItems = useMemo(
    () => items.filter((item) => !item.is_checked),
    [items],
  )
  const checkedItems = useMemo(
    () => items.filter((item) => item.is_checked),
    [items],
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!itemName.trim()) return

    setSubmitting(true)
    try {
      await onAddItem({
        item_name: itemName.trim(),
        quantity: quantity.trim(),
      })
      setItemName('')
      setQuantity('')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleClearChecked() {
    if (checkedItems.length === 0) return
    setClearing(true)
    try {
      await onClearChecked()
    } finally {
      setClearing(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl animate-fade-up px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <button
          id="shopping-back-home"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
        >
          <ArrowLeft size={17} />
          Volver al recetario
        </button>

        {checkedItems.length > 0 && (
          <button
            id="shopping-clear-checked"
            type="button"
            disabled={clearing}
            onClick={handleClearChecked}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
          >
            {clearing ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            Limpiar comprados ({checkedItems.length})
          </button>
        )}
      </div>

      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <ShoppingBasket size={24} strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Lista de Compras
          </h1>
          <p className="text-sm text-stone-500">
            {pendingItems.length === 0
              ? 'Sin pendientes por comprar.'
              : `${pendingItems.length} ${
                  pendingItems.length === 1
                    ? 'producto pendiente'
                    : 'productos pendientes'
                } · Compartida en el hogar`}
          </p>
        </div>
      </div>

      {/* Add new item form */}
      <form
        onSubmit={handleSubmit}
        className="mb-7 rounded-3xl bg-white p-4 shadow-xs ring-1 ring-stone-200/80 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="shopping-item-name-input"
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Agregar producto (ej. Pechuga de pollo, Palta...)"
            required
            className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
          />
          <div className="flex gap-2.5">
            <input
              id="shopping-item-qty-input"
              type="text"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Cantidad (ej. 500 g)"
              className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none sm:w-40"
            />
            <button
              id="shopping-add-button"
              type="submit"
              disabled={submitting || !itemName.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Plus size={17} strokeWidth={2.4} />
              )}
              <span>Agregar</span>
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-2xl bg-stone-200/60"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <section className="rounded-3xl bg-white p-8 text-center shadow-xs ring-1 ring-stone-200/80">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
            <ShoppingBasket size={22} />
          </div>
          <h2 className="font-display text-lg font-semibold text-stone-900">
            La lista está vacía
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Agregá productos manualmente arriba o mandá los ingredientes directo
            desde el Modo Cocina de cualquier receta.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Pending items */}
          {pendingItems.length > 0 && (
            <section aria-label="Productos pendientes">
              <h2 className="mb-2.5 px-1 text-xs font-semibold tracking-wider text-stone-500 uppercase">
                Por comprar ({pendingItems.length})
              </h2>
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl bg-white shadow-xs ring-1 ring-stone-200/80">
                {pendingItems.map((item) => {
                  const linkedRecipe = item.recipe_id
                    ? recipeTitleById.get(item.recipe_id)
                    : null

                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-stone-50/80"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleItem(item.id, !item.is_checked)}
                        aria-label={`Marcar ${item.item_name} como comprado`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 border-stone-300 bg-white text-transparent transition hover:border-amber-500"
                      >
                        <Check size={14} strokeWidth={3} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleItem(item.id, !item.is_checked)}
                        className="flex min-w-0 flex-1 flex-col text-left"
                      >
                        <span className="text-sm font-medium text-stone-900">
                          {item.item_name}
                          {item.quantity && (
                            <span className="ml-2 inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                              {item.quantity}
                            </span>
                          )}
                        </span>
                        {linkedRecipe && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation()
                              onOpenRecipe(linkedRecipe)
                            }}
                            className="mt-0.5 inline-flex w-fit text-[11px] font-medium text-stone-400 underline-offset-2 hover:text-amber-700 hover:underline"
                          >
                            De: {linkedRecipe.title}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Eliminar ${item.item_name}`}
                        className="rounded-xl p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* Checked items */}
          {checkedItems.length > 0 && (
            <section aria-label="Productos comprados">
              <h2 className="mb-2.5 px-1 text-xs font-semibold tracking-wider text-stone-400 uppercase">
                En el carrito ({checkedItems.length})
              </h2>
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-3xl bg-stone-100/70 ring-1 ring-stone-200/70">
                {checkedItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3 text-stone-400"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleItem(item.id, !item.is_checked)}
                      aria-label={`Desmarcar ${item.item_name}`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white transition hover:bg-amber-700"
                    >
                      <Check size={14} strokeWidth={3} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleItem(item.id, !item.is_checked)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="truncate text-sm line-through">
                        {item.item_name}
                      </span>
                      {item.quantity && (
                        <span className="shrink-0 text-xs line-through">
                          ({item.quantity})
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Eliminar ${item.item_name}`}
                      className="rounded-xl p-2 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
