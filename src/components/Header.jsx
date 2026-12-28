import {
  ChefHat,
  LogOut,
  Plus,
  ShoppingBasket,
} from 'lucide-react'

export default function Header({
  householdName,
  displayName,
  pendingShoppingCount,
  activeView,
  onGoHome,
  onOpenShoppingList,
  onNewRecipe,
  onSignOut,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          id="nav-brand-home"
          type="button"
          onClick={onGoHome}
          className="group flex min-w-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-stone-50 shadow-xs transition group-hover:bg-amber-700">
            <ChefHat size={20} strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <span className="font-display block truncate text-lg font-semibold leading-tight tracking-tight text-stone-900">
              {householdName || 'Nuestra Cocina'}
            </span>
            <span className="block truncate text-[11px] font-medium text-stone-500">
              {displayName ? `Hola, ${displayName}` : 'Elías e Ivana'}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            id="nav-shopping-list-button"
            type="button"
            onClick={onOpenShoppingList}
            aria-label="Abrir lista de compras"
            className={`relative inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
              activeView === 'shopping'
                ? 'bg-stone-900 text-stone-50'
                : 'bg-white text-stone-700 ring-1 ring-stone-200/90 hover:bg-stone-100'
            }`}
          >
            <ShoppingBasket size={17} />
            <span className="hidden sm:inline">Compras</span>
            {pendingShoppingCount > 0 && (
              <span
                className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                  activeView === 'shopping'
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {pendingShoppingCount > 99 ? '99+' : pendingShoppingCount}
              </span>
            )}
          </button>

          <button
            id="nav-new-recipe-button"
            type="button"
            onClick={onNewRecipe}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.98]"
          >
            <Plus size={17} strokeWidth={2.4} />
            <span className="hidden sm:inline">Nueva receta</span>
            <span className="sm:hidden">Nueva</span>
          </button>

          <button
            id="nav-logout-button"
            type="button"
            onClick={onSignOut}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="inline-flex h-9.5 w-9.5 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-200/70 hover:text-stone-800"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </header>
  )
}
