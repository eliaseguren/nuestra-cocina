import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  Flame,
  Image as ImageIcon,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { RECIPE_CATEGORIES } from '../constants/recipes'
import {
  GEMINI_IMPORT_PROMPT,
  normalizeRecipeTitle,
  parseMarkdownRecipes,
} from '../utils/markdownRecipeParser'
import RecipeImage from './RecipeImage'

export default function ImportRecipesModal({
  existingRecipes = [],
  onClose,
  onImportRecipes,
}) {
  const [step, setStep] = useState('input') // 'input' | 'preview'
  const [markdownText, setMarkdownText] = useState('')
  const [loadedFileNames, setLoadedFileNames] = useState([])
  const [parsedRecipes, setParsedRecipes] = useState([])
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [autoCalculateMacros, setAutoCalculateMacros] = useState(false)
  const [showPromptPreview, setShowPromptPreview] = useState(false)
  const [promptCopied, setPromptCopied] = useState(false)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')

  const fileInputRef = useRef(null)

  const existingByNormTitle = useMemo(() => {
    const map = new Map()
    for (const r of existingRecipes) {
      const norm = normalizeRecipeTitle(r.title)
      if (norm && !map.has(norm)) {
        map.set(norm, r)
      }
    }
    return map
  }, [existingRecipes])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(e) {
      if (e.key === 'Escape' && !importing) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose, importing])

  const liveDetectedCount = useMemo(() => {
    if (!markdownText.trim()) return 0
    return parseMarkdownRecipes(markdownText).length
  }, [markdownText])

  // Compute live duplicate status for every recipe in preview (reacts if user edits titles)
  const recipesWithDupStatus = useMemo(() => {
    const seenInBatch = new Set()

    return parsedRecipes.map((rec) => {
      const norm = normalizeRecipeTitle(rec.title)
      const existingMatch = norm ? existingByNormTitle.get(norm) || null : null
      const isBatchDuplicate = Boolean(norm && seenInBatch.has(norm))

      if (norm) seenInBatch.add(norm)

      return {
        ...rec,
        existingMatch,
        isBatchDuplicate,
        isDuplicate: Boolean(existingMatch || isBatchDuplicate),
      }
    })
  }, [parsedRecipes, existingByNormTitle])

  const actionableRecipes = useMemo(
    () =>
      recipesWithDupStatus.filter((r) => {
        if (r.isBatchDuplicate) return false
        if (r.existingMatch) return r.duplicateAction === 'update'
        return r.selected
      }),
    [recipesWithDupStatus],
  )

  const duplicateSummary = useMemo(() => {
    const existingCount = recipesWithDupStatus.filter(
      (r) => Boolean(r.existingMatch) && !r.isBatchDuplicate,
    ).length
    const batchCount = recipesWithDupStatus.filter(
      (r) => r.isBatchDuplicate,
    ).length
    return { existingCount, batchCount, total: existingCount + batchCount }
  }, [recipesWithDupStatus])

  const missingMacrosCount = useMemo(
    () =>
      actionableRecipes.filter(
        (r) => !r.kcal_per_serving && (r.ingredients || []).length > 0,
      ).length,
    [actionableRecipes],
  )

  const selectableNewCount = useMemo(
    () => recipesWithDupStatus.filter((r) => !r.isDuplicate).length,
    [recipesWithDupStatus],
  )

  const selectedNewCount = useMemo(
    () =>
      recipesWithDupStatus.filter((r) => !r.isDuplicate && r.selected).length,
    [recipesWithDupStatus],
  )

  async function handleCopyGeminiPrompt() {
    try {
      await navigator.clipboard.writeText(GEMINI_IMPORT_PROMPT)
      setPromptCopied(true)
      setTimeout(() => setPromptCopied(false), 2500)
    } catch {
      setShowPromptPreview(true)
      setError(
        'No pudimos copiar automáticamente. Podés copiar el prompt manualmente desde el recuadro de abajo.',
      )
    }
  }

  async function handleFilesSelected(fileList) {
    setError('')
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    try {
      const contents = await Promise.all(files.map((file) => file.text()))
      const combined = contents
        .map((c) => c.trim())
        .filter(Boolean)
        .join('\n\n---\n\n')

      setMarkdownText((prev) =>
        prev.trim() ? `${prev.trim()}\n\n---\n\n${combined}` : combined,
      )
      setLoadedFileNames((prev) => [...prev, ...files.map((f) => f.name)])
    } catch {
      setError('No pudimos leer el archivo seleccionado. Probá con un .md o .txt.')
    }
  }

  function handleGoToPreview() {
    setError('')
    const rawRecipes = parseMarkdownRecipes(markdownText)
    if (rawRecipes.length === 0) {
      setError(
        'No detectamos ninguna receta en el texto. Revisá que cada receta tenga un título (# Título) o usá el prompt de Gemini.',
      )
      return
    }

    const seenInBatch = new Set()
    const initialized = rawRecipes.map((rec) => {
      const norm = normalizeRecipeTitle(rec.title)
      const isExisting = Boolean(norm && existingByNormTitle.has(norm))
      const isBatchDup = Boolean(norm && seenInBatch.has(norm))
      if (norm) seenInBatch.add(norm)

      return {
        ...rec,
        selected: !isExisting && !isBatchDup,
        duplicateAction: 'skip', // 'skip' | 'update'
      }
    })

    setParsedRecipes(initialized)
    setStep('preview')
  }

  function updateParsedRecipe(localId, field, value) {
    setParsedRecipes((prev) =>
      prev.map((r) => (r.localId === localId ? { ...r, [field]: value } : r)),
    )
  }

  function toggleAllNewSelection() {
    const shouldSelectAll = selectedNewCount < selectableNewCount
    setParsedRecipes((prev) =>
      prev.map((r) => {
        const norm = normalizeRecipeTitle(r.title)
        if (norm && existingByNormTitle.has(norm)) return r
        return { ...r, selected: shouldSelectAll }
      }),
    )
  }

  function toggleExpanded(localId) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(localId)) next.delete(localId)
      else next.add(localId)
      return next
    })
  }

  async function handleConfirmImport() {
    setError('')
    if (actionableRecipes.length === 0) {
      setError('No hay recetas nuevas o marcadas para actualizar.')
      return
    }

    setImporting(true)
    setProgress({ current: 0, total: actionableRecipes.length, title: '' })

    try {
      await onImportRecipes(actionableRecipes, {
        autoCalculateMacros,
        onProgress: (nextProgress) => setProgress(nextProgress),
      })
      onClose()
    } catch (err) {
      setError(
        err?.message ||
          'Ocurrió un error al importar las recetas. Revisá tu conexión e intentá nuevamente.',
      )
      setImporting(false)
      setProgress(null)
    }
  }

  const updateCount = actionableRecipes.filter(
    (r) => Boolean(r.existingMatch) && r.duplicateAction === 'update',
  ).length
  const createCount = actionableRecipes.length - updateCount

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/55 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-stone-50 shadow-2xl ring-1 ring-stone-200 sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200/90 bg-white px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            {step === 'preview' && !importing && (
              <button
                type="button"
                onClick={() => setStep('input')}
                aria-label="Volver al paso anterior"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div>
              <h2
                id="import-modal-title"
                className="font-display text-xl font-semibold text-stone-900"
              >
                {step === 'input'
                  ? 'Importar recetas desde Markdown'
                  : `Revisar recetas (${actionableRecipes.length}/${parsedRecipes.length})`}
              </h2>
              <p className="text-xs text-stone-500">
                {step === 'input'
                  ? 'Pedile el .md a Gemini, subilo o pegalo acá. Si hay repetidas, se detectan automáticamente.'
                  : 'Podés ajustar título, categoría o foto ahora, o editarlas después en cualquier momento.'}
              </p>
            </div>
          </div>

          <button
            id="import-modal-close"
            type="button"
            disabled={importing}
            onClick={onClose}
            aria-label="Cerrar importador"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-rose-50 p-3.5 text-xs font-medium text-rose-800 ring-1 ring-rose-200/80"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'input' ? (
            <>
              {/* Gemini prompt helper card */}
              <section className="rounded-2xl bg-amber-50/90 p-4 ring-1 ring-amber-200/80 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs">
                      <Sparkles size={17} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-amber-950">
                        Prompt listo para Gemini
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-amber-900/85">
                        Copiá este prompt, pegale tus recetas a Gemini y pegá el
                        resultado acá abajo (o guardalo como <code>.md</code>).
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      id="copy-gemini-prompt-button"
                      type="button"
                      onClick={handleCopyGeminiPrompt}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-xs transition hover:bg-stone-800 active:scale-[0.98]"
                    >
                      {promptCopied ? (
                        <>
                          <Check size={14} className="text-emerald-400" />
                          <span>¡Prompt copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={14} />
                          <span>Copiar prompt</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPromptPreview((v) => !v)}
                      className="rounded-xl bg-white/80 px-2.5 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200/80 transition hover:bg-white"
                    >
                      {showPromptPreview ? 'Ocultar' : 'Ver'}
                    </button>
                  </div>
                </div>

                {showPromptPreview && (
                  <pre className="mt-3 max-h-52 overflow-auto rounded-xl bg-white/90 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-stone-700 ring-1 ring-amber-200/70">
                    {GEMINI_IMPORT_PROMPT}
                  </pre>
                )}
              </section>

              {/* Upload .md file */}
              <section className="rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
                      <Upload size={17} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        Subir archivo .md
                      </h3>
                      <p className="text-xs text-stone-500">
                        Podés elegir uno o varios archivos Markdown (<code>.md</code> o{' '}
                        <code>.txt</code>).
                      </p>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    id="import-markdown-file-input"
                    type="file"
                    accept=".md,.markdown,.txt,text/markdown,text/plain"
                    multiple
                    onChange={(e) => {
                      handleFilesSelected(e.target.files)
                      e.target.value = ''
                    }}
                    className="hidden"
                  />
                  <button
                    id="select-md-file-button"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-100 px-4 py-2.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-200/80"
                  >
                    <FileText size={15} />
                    Elegir archivo .md
                  </button>
                </div>

                {loadedFileNames.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {loadedFileNames.map((name, i) => (
                      <span
                        key={`${name}-${i}`}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200/80"
                      >
                        <FileText size={12} />
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </section>

              {/* Paste Markdown textarea */}
              <section className="rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="import-markdown-textarea"
                    className="text-xs font-semibold tracking-wide text-stone-600 uppercase"
                  >
                    O pegá el Markdown directo acá
                  </label>
                  {markdownText.trim() && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                      {liveDetectedCount === 0
                        ? 'Sin recetas detectadas'
                        : `${liveDetectedCount} ${
                            liveDetectedCount === 1
                              ? 'receta detectada'
                              : 'recetas detectadas'
                          }`}
                    </span>
                  )}
                </div>

                <textarea
                  id="import-markdown-textarea"
                  rows={9}
                  value={markdownText}
                  onChange={(e) => setMarkdownText(e.target.value)}
                  placeholder={`# Pollo grillado con arroz yamaní\n- **Categoría:** Proteico\n- **Porciones:** 2\n- **Tiempo:** 25 min\n\n## Ingredientes\n- 300 g | Pechuga de pollo\n- 120 g | Arroz yamaní\n\n## Pasos\n1. Cocinar el arroz...\n2. Grillar el pollo...`}
                  className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 font-mono text-xs leading-relaxed text-stone-900 placeholder:text-stone-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
              </section>
            </>
          ) : (
            <>
              {/* Duplicate notice banner */}
              {duplicateSummary.total > 0 && (
                <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 ring-1 ring-amber-200/80">
                  <Info
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-700"
                  />
                  <div>
                    <p className="font-semibold">
                      {duplicateSummary.total === 1
                        ? 'Detectamos 1 receta repetida'
                        : `Detectamos ${duplicateSummary.total} recetas repetidas`}
                    </p>
                    <p className="mt-0.5 text-amber-900/90">
                      Se omiten automáticamente para no crear duplicados. En las
                      que ya existen en tu recetario, si querés pisar sus datos,
                      podés elegir <strong>Actualizar existente</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Preview controls */}
              <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200/80 sm:flex-row sm:items-center sm:justify-between">
                {selectableNewCount > 0 ? (
                  <button
                    type="button"
                    disabled={importing}
                    onClick={toggleAllNewSelection}
                    className="inline-flex w-fit items-center gap-2 text-xs font-semibold text-stone-700 hover:text-stone-950"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition ${
                        selectedNewCount === selectableNewCount
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-stone-300 bg-white text-transparent'
                      }`}
                    >
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {selectedNewCount === selectableNewCount
                      ? `Deseleccionar nuevas (${selectableNewCount})`
                      : `Seleccionar nuevas (${selectableNewCount})`}
                  </button>
                ) : (
                  <span className="text-xs font-medium text-stone-500">
                    Todas las recetas detectadas ya existen en tu recetario.
                  </span>
                )}

                {missingMacrosCount > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                    <input
                      type="checkbox"
                      disabled={importing}
                      checked={autoCalculateMacros}
                      onChange={(e) => setAutoCalculateMacros(e.target.checked)}
                      className="h-4 w-4 rounded border-stone-300 accent-amber-600"
                    />
                    <Sparkles size={14} className="text-amber-600" />
                    <span>
                      Calcular macros con IA al importar ({missingMacrosCount}{' '}
                      sin macros)
                    </span>
                  </label>
                )}
              </div>

              {/* Progress indicator during batch import */}
              {importing && progress && (
                <div className="rounded-2xl bg-stone-900 p-4 text-stone-50 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2">
                      <Loader2
                        size={15}
                        className="animate-spin text-amber-400"
                      />
                      Procesando {progress.current} de {progress.total}...
                    </span>
                    <span className="text-amber-300">
                      {Math.round(
                        (progress.current / Math.max(1, progress.total)) * 100,
                      )}
                      %
                    </span>
                  </div>
                  {progress.title && (
                    <p className="mt-1 truncate text-xs text-stone-300">
                      {progress.title}
                    </p>
                  )}
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-stone-700">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{
                        width: `${Math.round(
                          (progress.current / Math.max(1, progress.total)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Parsed recipe cards */}
              <div className="space-y-3">
                {recipesWithDupStatus.map((rec) => {
                  const isExpanded = expandedIds.has(rec.localId)
                  const willRun =
                    !rec.isBatchDuplicate &&
                    (rec.existingMatch
                      ? rec.duplicateAction === 'update'
                      : rec.selected)

                  return (
                    <article
                      key={rec.localId}
                      className={`rounded-2xl bg-white p-4 ring-1 transition ${
                        willRun
                          ? 'ring-stone-200/90 shadow-xs'
                          : 'bg-stone-50/70 opacity-65 ring-stone-200/70'
                      }`}
                    >
                      {/* Duplicate badge strip */}
                      {rec.isDuplicate && (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/90 px-3 py-2 text-[11px] text-amber-950 ring-1 ring-amber-200/80">
                          <span className="font-semibold">
                            {rec.isBatchDuplicate
                              ? 'Repetida dentro de este archivo — omitida para no duplicar'
                              : `Ya existe en tu recetario ("${rec.existingMatch.title}")`}
                          </span>

                          {rec.existingMatch && !rec.isBatchDuplicate && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={importing}
                                onClick={() =>
                                  updateParsedRecipe(
                                    rec.localId,
                                    'duplicateAction',
                                    'skip',
                                  )
                                }
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  rec.duplicateAction !== 'update'
                                    ? 'bg-stone-900 text-white'
                                    : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100'
                                }`}
                              >
                                Omitir
                              </button>
                              <button
                                type="button"
                                disabled={importing}
                                onClick={() =>
                                  updateParsedRecipe(
                                    rec.localId,
                                    'duplicateAction',
                                    'update',
                                  )
                                }
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  rec.duplicateAction === 'update'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-white text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100/60'
                                }`}
                              >
                                <RefreshCw size={11} />
                                Actualizar existente
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-start gap-3">
                        {!rec.isDuplicate ? (
                          <button
                            type="button"
                            disabled={importing}
                            onClick={() =>
                              updateParsedRecipe(
                                rec.localId,
                                'selected',
                                !rec.selected,
                              )
                            }
                            aria-label={`Seleccionar ${rec.title}`}
                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                              rec.selected
                                ? 'border-amber-600 bg-amber-600 text-white'
                                : 'border-stone-300 bg-white text-transparent'
                            }`}
                          >
                            <Check size={12} strokeWidth={3} />
                          </button>
                        ) : (
                          <div className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-stone-200 text-stone-500">
                            {rec.duplicateAction === 'update' &&
                            !rec.isBatchDuplicate ? (
                              <RefreshCw size={11} className="text-amber-700" />
                            ) : (
                              <X size={11} />
                            )}
                          </div>
                        )}

                        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-stone-200/80">
                          <RecipeImage
                            src={rec.image_url}
                            alt={rec.title}
                            className="h-full w-full"
                            iconSize={20}
                            label=""
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <input
                            type="text"
                            disabled={importing || rec.isBatchDuplicate}
                            value={rec.title}
                            onChange={(e) =>
                              updateParsedRecipe(
                                rec.localId,
                                'title',
                                e.target.value,
                              )
                            }
                            aria-label="Título de la receta"
                            className="w-full rounded-lg border border-transparent bg-stone-50 px-2.5 py-1.5 text-sm font-semibold text-stone-900 transition hover:border-stone-200 focus:border-amber-500 focus:bg-white focus:outline-none disabled:opacity-70"
                          />

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <select
                              disabled={importing || rec.isBatchDuplicate}
                              value={rec.category}
                              onChange={(e) =>
                                updateParsedRecipe(
                                  rec.localId,
                                  'category',
                                  e.target.value,
                                )
                              }
                              aria-label="Categoría"
                              className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-medium text-stone-700 focus:border-amber-500 focus:bg-white focus:outline-none"
                            >
                              {RECIPE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>

                            <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 font-medium text-stone-600">
                              <Users size={12} />
                              {rec.servings} porc.
                            </span>

                            {rec.prep_time_min && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 font-medium text-stone-600">
                                <Clock size={12} />
                                {rec.prep_time_min} min
                              </span>
                            )}

                            <span className="rounded-lg bg-stone-100 px-2 py-1 font-medium text-stone-600">
                              {rec.ingredients.length} ingr. · {rec.steps.length}{' '}
                              pasos
                            </span>

                            {rec.kcal_per_serving && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">
                                <Flame size={12} />
                                {rec.kcal_per_serving} kcal
                              </span>
                            )}
                          </div>

                          {/* Optional quick image URL edit */}
                          <div className="relative">
                            <ImageIcon
                              size={13}
                              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-stone-400"
                            />
                            <input
                              type="url"
                              disabled={importing || rec.isBatchDuplicate}
                              value={rec.image_url}
                              onChange={(e) =>
                                updateParsedRecipe(
                                  rec.localId,
                                  'image_url',
                                  e.target.value,
                                )
                              }
                              placeholder="URL de foto (opcional — podés agregarla o cambiarla después)"
                              className="w-full rounded-lg border border-stone-200/80 bg-stone-50/70 py-1.5 pr-2.5 pl-7 text-xs text-stone-700 placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExpanded(rec.localId)}
                          aria-label={
                            isExpanded
                              ? 'Ocultar detalle'
                              : 'Ver ingredientes y pasos'
                          }
                          className="rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                        >
                          {isExpanded ? (
                            <ChevronUp size={17} />
                          ) : (
                            <ChevronDown size={17} />
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-stone-100 pt-3.5 text-xs sm:grid-cols-2">
                          <div>
                            <p className="mb-1.5 font-semibold tracking-wide text-stone-500 uppercase">
                              Ingredientes ({rec.ingredients.length})
                            </p>
                            {rec.ingredients.length > 0 ? (
                              <ul className="space-y-1 text-stone-700">
                                {rec.ingredients.map((ing, i) => (
                                  <li key={i}>
                                    <span className="font-semibold text-stone-900">
                                      {[ing.quantity, ing.unit]
                                        .filter(Boolean)
                                        .join(' ')}
                                    </span>{' '}
                                    {ing.name}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-stone-400">Sin ingredientes</p>
                            )}
                          </div>

                          <div>
                            <p className="mb-1.5 font-semibold tracking-wide text-stone-500 uppercase">
                              Pasos ({rec.steps.length})
                            </p>
                            {rec.steps.length > 0 ? (
                              <ol className="list-decimal space-y-1 pl-4 text-stone-700">
                                {rec.steps.map((stepText, i) => (
                                  <li key={i}>{stepText}</li>
                                ))}
                              </ol>
                            ) : (
                              <p className="text-stone-400">Sin pasos</p>
                            )}

                            {rec.tips && (
                              <p className="mt-2.5 rounded-lg bg-amber-50 p-2 text-amber-900">
                                <strong>Consejos:</strong> {rec.tips}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2.5 border-t border-stone-200/90 bg-white px-5 py-4 sm:px-6">
          {step === 'input' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-100"
              >
                Cancelar
              </button>
              <button
                id="import-preview-button"
                type="button"
                disabled={!markdownText.trim()}
                onClick={handleGoToPreview}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previsualizar{' '}
                {liveDetectedCount > 0 ? `(${liveDetectedCount})` : ''}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={importing}
                onClick={() => setStep('input')}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-100 disabled:opacity-40"
              >
                Volver
              </button>
              <button
                id="import-confirm-button"
                type="button"
                disabled={importing || actionableRecipes.length === 0}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Importando...</span>
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    <span>
                      {createCount > 0 && updateCount > 0
                        ? `Importar ${createCount} y actualizar ${updateCount}`
                        : updateCount > 0
                          ? `Actualizar ${updateCount} ${
                              updateCount === 1 ? 'receta' : 'recetas'
                            }`
                          : `Importar ${createCount} ${
                              createCount === 1 ? 'receta' : 'recetas'
                            }`}
                    </span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
