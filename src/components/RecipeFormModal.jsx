import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { COMMON_UNITS, RECIPE_CATEGORIES } from '../constants/recipes'
import { calculateMacros } from '../services/recipesService'
import RecipeImage from './RecipeImage'

function createEmptyIngredient() {
  return {
    localId: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
    quantity: '',
    unit: '',
    name: '',
  }
}

function createEmptyStep() {
  return {
    localId: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
    text: '',
  }
}

function buildInitialState(recipe) {
  if (!recipe) {
    return {
      title: '',
      category: RECIPE_CATEGORIES[0],
      image_url: '',
      servings: '2',
      prep_time_min: '',
      tips: '',
      kcal_per_serving: '',
      protein_g: '',
      carbs_g: '',
      fat_g: '',
      ai_nutrition_note: '',
      ingredients: [createEmptyIngredient()],
      steps: [createEmptyStep()],
    }
  }

  const initialIngredients =
    Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0
      ? recipe.ingredients.map((ing) => ({
          localId: ing.id || String(Math.random()),
          quantity: ing.quantity ?? '',
          unit: ing.unit ?? '',
          name: ing.name ?? '',
        }))
      : [createEmptyIngredient()]

  const initialSteps =
    Array.isArray(recipe.steps) && recipe.steps.length > 0
      ? recipe.steps.map((text, idx) => ({
          localId: `step-${idx}-${Math.random()}`,
          text: String(text),
        }))
      : [createEmptyStep()]

  return {
    title: recipe.title ?? '',
    category: recipe.category ?? RECIPE_CATEGORIES[0],
    image_url: recipe.image_url ?? '',
    servings: recipe.servings != null ? String(recipe.servings) : '2',
    prep_time_min:
      recipe.prep_time_min != null ? String(recipe.prep_time_min) : '',
    tips: recipe.tips ?? '',
    kcal_per_serving:
      recipe.kcal_per_serving != null ? String(recipe.kcal_per_serving) : '',
    protein_g: recipe.protein_g != null ? String(recipe.protein_g) : '',
    carbs_g: recipe.carbs_g != null ? String(recipe.carbs_g) : '',
    fat_g: recipe.fat_g != null ? String(recipe.fat_g) : '',
    ai_nutrition_note: recipe.ai_nutrition_note ?? '',
    ingredients: initialIngredients,
    steps: initialSteps,
  }
}

export default function RecipeFormModal({ recipe, onClose, onSave }) {
  const isEditing = Boolean(recipe?.id)
  const [form, setForm] = useState(() => buildInitialState(recipe))
  const [saving, setSaving] = useState(false)
  const [calculatingMacros, setCalculatingMacros] = useState(false)
  const [error, setError] = useState('')
  const [macroFeedback, setMacroFeedback] = useState('')

  // Lock background scroll while modal is open and support Escape key
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(e) {
      if (e.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, saving])

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  /* Ingredient list helpers */
  function updateIngredient(index, field, value) {
    setForm((prev) => {
      const next = [...prev.ingredients]
      next[index] = { ...next[index], [field]: value }
      return { ...prev, ingredients: next }
    })
  }

  function addIngredient() {
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, createEmptyIngredient()],
    }))
  }

  function removeIngredient(index) {
    setForm((prev) => {
      if (prev.ingredients.length <= 1) {
        return { ...prev, ingredients: [createEmptyIngredient()] }
      }
      return {
        ...prev,
        ingredients: prev.ingredients.filter((_, i) => i !== index),
      }
    })
  }

  function moveIngredient(index, direction) {
    setForm((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.ingredients.length) return prev
      const next = [...prev.ingredients]
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...prev, ingredients: next }
    })
  }

  /* Step list helpers */
  function updateStep(index, value) {
    setForm((prev) => {
      const next = [...prev.steps]
      next[index] = { ...next[index], text: value }
      return { ...prev, steps: next }
    })
  }

  function addStep() {
    setForm((prev) => ({
      ...prev,
      steps: [...prev.steps, createEmptyStep()],
    }))
  }

  function removeStep(index) {
    setForm((prev) => {
      if (prev.steps.length <= 1) {
        return { ...prev, steps: [createEmptyStep()] }
      }
      return {
        ...prev,
        steps: prev.steps.filter((_, i) => i !== index),
      }
    })
  }

  function moveStep(index, direction) {
    setForm((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.steps.length) return prev
      const next = [...prev.steps]
      ;[next[index], next[target]] = [next[target], next[index]]
      return { ...prev, steps: next }
    })
  }

  async function handleCalculateMacros() {
    setError('')
    setMacroFeedback('')

    const validIngredients = form.ingredients.filter((ing) => ing.name.trim())
    if (validIngredients.length === 0) {
      setError(
        'Agregá al menos un ingrediente antes de calcular los macros con IA.',
      )
      return
    }

    setCalculatingMacros(true)
    try {
      const result = await calculateMacros({
        title: form.title || 'Receta casera',
        servings: form.servings || 1,
        ingredients: validIngredients,
      })

      setForm((prev) => ({
        ...prev,
        kcal_per_serving:
          result.kcal_per_serving != null
            ? String(result.kcal_per_serving)
            : prev.kcal_per_serving,
        protein_g:
          result.protein_g != null ? String(result.protein_g) : prev.protein_g,
        carbs_g:
          result.carbs_g != null ? String(result.carbs_g) : prev.carbs_g,
        fat_g: result.fat_g != null ? String(result.fat_g) : prev.fat_g,
        ai_nutrition_note:
          result.ai_nutrition_note || prev.ai_nutrition_note,
      }))
      setMacroFeedback('Macros calculados. Podés ajustarlos manualmente si querés.')
    } catch (err) {
      setError(
        err?.message ||
          'No se pudieron calcular los macros con IA. Revisá tu conexión e intentá de nuevo.',
      )
    } finally {
      setCalculatingMacros(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!form.title.trim()) {
      setError('Ingresá un título para la receta.')
      return
    }

    const servingsNum = Number.parseInt(form.servings, 10)
    if (!Number.isFinite(servingsNum) || servingsNum < 1) {
      setError('Las porciones deben ser al menos 1.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        image_url: form.image_url.trim(),
        servings: servingsNum,
        prep_time_min: form.prep_time_min,
        tips: form.tips,
        kcal_per_serving: form.kcal_per_serving,
        protein_g: form.protein_g,
        carbs_g: form.carbs_g,
        fat_g: form.fat_g,
        ai_nutrition_note: form.ai_nutrition_note,
        ingredients: form.ingredients
          .filter((ing) => ing.name.trim())
          .map((ing) => ({
            quantity: ing.quantity,
            unit: ing.unit,
            name: ing.name.trim(),
          })),
        steps: form.steps.map((s) => s.text.trim()).filter(Boolean),
      }

      await onSave(payload, recipe?.id || null)
    } catch (err) {
      setError(err?.message || 'Ocurrió un error al guardar la receta.')
      setSaving(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-form-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/55 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-stone-50 shadow-2xl ring-1 ring-stone-200 sm:rounded-3xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-stone-200/90 bg-white px-5 py-4 sm:px-6">
          <div>
            <h2
              id="recipe-form-modal-title"
              className="font-display text-xl font-semibold text-stone-900"
            >
              {isEditing ? 'Editar receta' : 'Nueva receta'}
            </h2>
            <p className="text-xs text-stone-500">
              {isEditing
                ? 'Actualizá los ingredientes, pasos o macros.'
                : 'Sumá un nuevo plato al recetario compartido.'}
            </p>
          </div>
          <button
            id="recipe-form-close"
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="recipe-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6"
        >
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-rose-50 p-3.5 text-xs font-medium text-rose-800 ring-1 ring-rose-200/80"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Basics section */}
          <section className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
            <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Datos básicos
            </h3>

            <div>
              <label
                htmlFor="recipe-title"
                className="mb-1.5 block text-xs font-semibold text-stone-700"
              >
                Título de la receta *
              </label>
              <input
                id="recipe-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Ej. Bowl de pollo grillado con arroz yamaní y palta"
                className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label
                  htmlFor="recipe-category"
                  className="mb-1.5 block text-xs font-semibold text-stone-700"
                >
                  Categoría
                </label>
                <select
                  id="recipe-category"
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2.5 text-sm text-stone-900 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                >
                  {RECIPE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="recipe-servings"
                  className="mb-1.5 block text-xs font-semibold text-stone-700"
                >
                  Porciones *
                </label>
                <input
                  id="recipe-servings"
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={form.servings}
                  onChange={(e) => updateField('servings', e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipe-prep-time"
                  className="mb-1.5 block text-xs font-semibold text-stone-700"
                >
                  Tiempo (min)
                </label>
                <input
                  id="recipe-prep-time"
                  type="number"
                  min={0}
                  max={1440}
                  value={form.prep_time_min}
                  onChange={(e) => updateField('prep_time_min', e.target.value)}
                  placeholder="Ej. 25"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>
            </div>

            {/* Image URL + Live Preview */}
            <div>
              <label
                htmlFor="recipe-image-url"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-700"
              >
                <ImageIcon size={14} className="text-amber-700" />
                URL de la foto
              </label>
              <div className="flex gap-2">
                <input
                  id="recipe-image-url"
                  type="url"
                  value={form.image_url}
                  onChange={(e) => updateField('image_url', e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
                {form.image_url && (
                  <button
                    type="button"
                    onClick={() => updateField('image_url', '')}
                    aria-label="Borrar URL de imagen"
                    className="rounded-xl border border-stone-200 px-3 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="mt-3 overflow-hidden rounded-2xl ring-1 ring-stone-200/80">
                <RecipeImage
                  src={form.image_url}
                  alt={form.title || 'Vista previa'}
                  className="aspect-[16/7] w-full"
                  iconSize={28}
                  label={
                    form.image_url.trim()
                      ? 'No se pudo cargar la imagen'
                      : 'Vista previa de la foto'
                  }
                />
              </div>
            </div>
          </section>

          {/* Dynamic Ingredients section */}
          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
                Ingredientes
              </h3>
              <span className="text-[11px] text-stone-400">
                Cantidad · Unidad · Ingrediente
              </span>
            </div>

            <datalist id="common-cooking-units">
              {COMMON_UNITS.map((unit) => (
                <option key={unit} value={unit} />
              ))}
            </datalist>

            <div className="space-y-2.5">
              {form.ingredients.map((ing, index) => (
                <div
                  key={ing.localId}
                  className="flex flex-col gap-2 rounded-2xl bg-stone-50/80 p-2.5 ring-1 ring-stone-200/70 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-2 sm:w-44 sm:shrink-0">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={ing.quantity}
                      onChange={(e) =>
                        updateIngredient(index, 'quantity', e.target.value)
                      }
                      placeholder="Cant."
                      aria-label={`Cantidad del ingrediente ${index + 1}`}
                      className="w-20 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                    />
                    <input
                      type="text"
                      list="common-cooking-units"
                      value={ing.unit}
                      onChange={(e) =>
                        updateIngredient(index, 'unit', e.target.value)
                      }
                      placeholder="Unidad"
                      aria-label={`Unidad del ingrediente ${index + 1}`}
                      className="w-24 flex-1 rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={ing.name}
                      onChange={(e) =>
                        updateIngredient(index, 'name', e.target.value)
                      }
                      placeholder="Nombre del ingrediente (ej. Pechuga de pollo)"
                      aria-label={`Nombre del ingrediente ${index + 1}`}
                      className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                    />

                    <div className="flex shrink-0 items-center">
                      <button
                        type="button"
                        onClick={() => moveIngredient(index, -1)}
                        disabled={index === 0}
                        aria-label="Subir ingrediente"
                        className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-30"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveIngredient(index, 1)}
                        disabled={index === form.ingredients.length - 1}
                        aria-label="Bajar ingrediente"
                        className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-30"
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeIngredient(index)}
                        aria-label="Quitar ingrediente"
                        className="rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              id="add-ingredient-button"
              type="button"
              onClick={addIngredient}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-200/80"
            >
              <Plus size={15} />
              Agregar ingrediente
            </button>
          </section>

          {/* Dynamic Steps section */}
          <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
            <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Pasos de preparación
            </h3>

            <div className="space-y-2.5">
              {form.steps.map((step, index) => (
                <div
                  key={step.localId}
                  className="flex items-start gap-2 rounded-2xl bg-stone-50/80 p-2.5 ring-1 ring-stone-200/70"
                >
                  <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-xs font-bold text-amber-900">
                    {index + 1}
                  </span>
                  <textarea
                    rows={2}
                    value={step.text}
                    onChange={(e) => updateStep(index, e.target.value)}
                    placeholder={`Describí el paso ${index + 1}...`}
                    aria-label={`Paso ${index + 1}`}
                    className="min-w-0 flex-1 resize-y rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                  />
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveStep(index, -1)}
                      disabled={index === 0}
                      aria-label="Subir paso"
                      className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-30"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(index, 1)}
                      disabled={index === form.steps.length - 1}
                      aria-label="Bajar paso"
                      className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-200/70 hover:text-stone-700 disabled:opacity-30"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(index)}
                      aria-label="Quitar paso"
                      className="rounded-lg p-1.5 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              id="add-step-button"
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-100 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-200/80"
            >
              <Plus size={15} />
              Agregar paso
            </button>
          </section>

          {/* AI Macros + Editable Nutrition section */}
          <section className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
                  Información nutricional (por porción)
                </h3>
                <p className="mt-0.5 text-xs text-stone-400">
                  Calculá automáticamente con IA o editá los valores a mano.
                </p>
              </div>

              <button
                id="calculate-macros-ai-button"
                type="button"
                disabled={calculatingMacros}
                onClick={handleCalculateMacros}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-amber-200 shadow-xs transition hover:bg-stone-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {calculatingMacros ? (
                  <>
                    <Loader2 size={15} className="animate-spin text-amber-300" />
                    <span>Calculando macros...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={15} className="text-amber-400" />
                    <span>Calcular macros con IA</span>
                  </>
                )}
              </button>
            </div>

            {macroFeedback && (
              <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200/80">
                {macroFeedback}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label
                  htmlFor="recipe-kcal"
                  className="mb-1 block text-xs font-semibold text-stone-600"
                >
                  Kcal
                </label>
                <input
                  id="recipe-kcal"
                  type="number"
                  min={0}
                  value={form.kcal_per_serving}
                  onChange={(e) =>
                    updateField('kcal_per_serving', e.target.value)
                  }
                  placeholder="480"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipe-protein"
                  className="mb-1 block text-xs font-semibold text-stone-600"
                >
                  Proteína (g)
                </label>
                <input
                  id="recipe-protein"
                  type="number"
                  step="any"
                  min={0}
                  value={form.protein_g}
                  onChange={(e) => updateField('protein_g', e.target.value)}
                  placeholder="38"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipe-carbs"
                  className="mb-1 block text-xs font-semibold text-stone-600"
                >
                  Carbos (g)
                </label>
                <input
                  id="recipe-carbs"
                  type="number"
                  step="any"
                  min={0}
                  value={form.carbs_g}
                  onChange={(e) => updateField('carbs_g', e.target.value)}
                  placeholder="42"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipe-fat"
                  className="mb-1 block text-xs font-semibold text-stone-600"
                >
                  Grasas (g)
                </label>
                <input
                  id="recipe-fat"
                  type="number"
                  step="any"
                  min={0}
                  value={form.fat_g}
                  onChange={(e) => updateField('fat_g', e.target.value)}
                  placeholder="16"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="recipe-ai-note"
                className="mb-1.5 block text-xs font-semibold text-stone-600"
              >
                Nota nutricional
              </label>
              <textarea
                id="recipe-ai-note"
                rows={2}
                value={form.ai_nutrition_note}
                onChange={(e) =>
                  updateField('ai_nutrition_note', e.target.value)
                }
                placeholder="Se completa automáticamente al calcular macros con IA (también podés editarla)."
                className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
              />
            </div>
          </section>

          {/* Tips section */}
          <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
            <label
              htmlFor="recipe-tips"
              className="block text-xs font-semibold tracking-wider text-stone-500 uppercase"
            >
              Consejos de cocina
            </label>
            <textarea
              id="recipe-tips"
              rows={3}
              value={form.tips}
              onChange={(e) => updateField('tips', e.target.value)}
              placeholder="Secretitos, variantes, conservación en freezer o acompañamientos ideales..."
              className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
            />
          </section>
        </form>

        {/* Sticky Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-stone-200/90 bg-white px-5 py-4 sm:px-6">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-100"
          >
            Cancelar
          </button>
          <button
            id="recipe-form-submit"
            type="submit"
            form="recipe-editor-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {isEditing ? 'Guardar cambios' : 'Crear receta'}
          </button>
        </div>
      </div>
    </div>
  )
}
