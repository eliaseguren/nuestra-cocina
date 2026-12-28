import { AlertCircle, CheckCircle2, X } from 'lucide-react'

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null

  const isError = toast.type === 'error'

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-5 left-4 z-50 mx-auto max-w-md animate-fade-up sm:right-6 sm:left-auto"
    >
      <div
        className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ring-1 ${
          isError
            ? 'bg-rose-950 text-rose-50 ring-rose-800'
            : 'bg-stone-900 text-stone-50 ring-stone-700'
        }`}
      >
        {isError ? (
          <AlertCircle size={18} className="shrink-0 text-rose-300" />
        ) : (
          <CheckCircle2 size={18} className="shrink-0 text-amber-400" />
        )}
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar notificación"
          className="rounded-lg p-1 text-stone-400 transition hover:bg-white/10 hover:text-white"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  )
}
