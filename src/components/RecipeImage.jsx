import { useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'

/**
 * Renders a recipe photo with an editorial stone/amber fallback
 * whenever image_url is empty or fails to load.
 */
export default function RecipeImage({
  src,
  alt,
  className = '',
  iconSize = 32,
  label = 'Sin foto',
}) {
  const [failedSrc, setFailedSrc] = useState(null)

  const trimmed = typeof src === 'string' ? src.trim() : ''
  const showFallback = !trimmed || failedSrc === trimmed

  if (showFallback) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-stone-100 via-amber-50/70 to-stone-200/70 text-stone-400 ${className}`}
        role="img"
        aria-label={alt || 'Imagen de receta no disponible'}
      >
        <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-amber-200/30 blur-xl" />
        <div className="absolute -bottom-8 -left-8 h-28 w-28 rounded-full bg-stone-300/30 blur-xl" />
        <div className="relative flex flex-col items-center gap-1.5 text-stone-400">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/75 text-amber-700/70 shadow-xs ring-1 ring-stone-200/70">
            <UtensilsCrossed size={iconSize * 0.72} strokeWidth={1.75} />
          </div>
          {label && (
            <span className="text-[11px] font-medium tracking-wide text-stone-500/80 uppercase">
              {label}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <img
      src={trimmed}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(trimmed)}
      className={`object-cover ${className}`}
    />
  )
}
