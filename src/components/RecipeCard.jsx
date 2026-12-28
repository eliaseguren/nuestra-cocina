import { Clock, Flame, Users } from 'lucide-react'
import {
  formatMacroValue,
  formatTime,
  getCategoryAccent,
} from '../constants/recipes'
import RecipeImage from './RecipeImage'

export default function RecipeCard({ recipe, onSelect }) {
  const prepLabel = formatTime(recipe.prep_time_min)
  const hasMacros =
    recipe.kcal_per_serving != null ||
    recipe.protein_g != null ||
    recipe.carbs_g != null ||
    recipe.fat_g != null

  return (
    <article
      onClick={() => onSelect(recipe)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(recipe)
        }
      }}
      role="button"
      tabIndex={0}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-3xl bg-white shadow-xs ring-1 ring-stone-200/80 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-stone-300 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        <RecipeImage
          src={recipe.image_url}
          alt={recipe.title}
          className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
        />
        {recipe.category && (
          <span
            className={`absolute top-3 left-3 inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-xs ring-1 backdrop-blur-xs ${getCategoryAccent(
              recipe.category,
            )}`}
          >
            {recipe.category}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="font-display line-clamp-2 text-lg font-semibold leading-snug text-stone-900 transition group-hover:text-amber-800">
          {recipe.title}
        </h3>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-stone-500">
          {prepLabel && (
            <span className="inline-flex items-center gap-1.5">
              <Clock size={14} className="text-amber-600" />
              {prepLabel}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-stone-400" />
            {recipe.servings || 1}{' '}
            {Number(recipe.servings) === 1 ? 'porción' : 'porciones'}
          </span>
        </div>

        <div className="mt-auto pt-4">
          {hasMacros ? (
            <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-stone-50 px-2.5 py-2 ring-1 ring-stone-200/60">
              <div className="text-center">
                <span className="flex items-center justify-center gap-0.5 text-[10px] font-semibold tracking-wide text-amber-700 uppercase">
                  <Flame size={10} />
                  kcal
                </span>
                <span className="mt-0.5 block text-xs font-bold text-stone-900">
                  {recipe.kcal_per_serving ?? '—'}
                </span>
              </div>
              <div className="border-l border-stone-200/70 text-center">
                <span className="block text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
                  P
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-stone-800">
                  {formatMacroValue(recipe.protein_g)}
                </span>
              </div>
              <div className="border-l border-stone-200/70 text-center">
                <span className="block text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
                  C
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-stone-800">
                  {formatMacroValue(recipe.carbs_g)}
                </span>
              </div>
              <div className="border-l border-stone-200/70 text-center">
                <span className="block text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
                  G
                </span>
                <span className="mt-0.5 block text-xs font-semibold text-stone-800">
                  {formatMacroValue(recipe.fat_g)}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-stone-50/80 px-3 py-2 text-center text-[11px] font-medium text-stone-400 ring-1 ring-stone-200/50">
              Macros pendientes de calcular
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
