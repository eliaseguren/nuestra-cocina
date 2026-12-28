export const RECIPE_CATEGORIES = [
  'Almuerzo / Cena',
  'Proteico',
  'Desayuno / Merienda',
  'Postre',
  'Meal Prep',
]

export const FILTER_CATEGORIES = ['Todas', ...RECIPE_CATEGORIES]

export const COMMON_UNITS = [
  'g',
  'kg',
  'ml',
  'l',
  'cdita',
  'cda',
  'taza',
  'u',
  'pizca',
  'a gusto',
]

/**
 * Formats a scaled numeric quantity into a clean, readable string for Spanish cooking UI.
 * Avoids floating-point noise like 1.33333333 or 0.30000000004.
 */
export function formatQuantity(value) {
  if (value === null || value === undefined || value === '') return ''
  const num = Number(value)
  if (!Number.isFinite(num)) return String(value)
  if (num === 0) return '0'

  // Round to 2 decimals max and strip trailing zeros
  const rounded = Math.round(num * 100) / 100
  if (Number.isInteger(rounded)) return String(rounded)

  // Common culinary fractions for intuitive reading in Modo Cocina
  const whole = Math.floor(rounded)
  const frac = Math.round((rounded - whole) * 100) / 100
  const fractionMap = {
    0.25: '¼',
    0.33: '⅓',
    0.5: '½',
    0.67: '⅔',
    0.75: '¾',
  }

  if (fractionMap[frac]) {
    return whole > 0 ? `${whole} ${fractionMap[frac]}` : fractionMap[frac]
  }

  return rounded.toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
}

export function scaleQuantity(quantity, baseServings, targetServings) {
  if (quantity === null || quantity === undefined || quantity === '') return null
  const num = Number(quantity)
  if (!Number.isFinite(num)) return null
  const base = Number(baseServings) > 0 ? Number(baseServings) : 1
  const target = Number(targetServings) > 0 ? Number(targetServings) : base
  return (num * target) / base
}

export function formatMacroValue(value, suffix = 'g') {
  if (value === null || value === undefined || value === '') return '—'
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  const rounded = Math.round(num * 10) / 10
  return `${Number.isInteger(rounded) ? rounded : rounded.toLocaleString('es-AR')}${suffix}`
}

export function formatTime(minutes) {
  if (!minutes || Number(minutes) <= 0) return null
  const mins = Math.round(Number(minutes))
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} h ${m} min` : `${h} h`
}

export function getCategoryAccent(category) {
  switch (category) {
    case 'Almuerzo / Cena':
      return 'bg-amber-50 text-amber-800 ring-amber-200/80'
    case 'Proteico':
      return 'bg-stone-900 text-amber-100 ring-stone-800'
    case 'Desayuno / Merienda':
      return 'bg-orange-50 text-orange-800 ring-orange-200/80'
    case 'Postre':
      return 'bg-rose-50 text-rose-800 ring-rose-200/70'
    case 'Meal Prep':
      return 'bg-emerald-50 text-emerald-800 ring-emerald-200/80'
    default:
      return 'bg-stone-100 text-stone-700 ring-stone-200'
  }
}
