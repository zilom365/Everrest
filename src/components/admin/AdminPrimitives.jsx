export function AdminHeader({ eyebrow = 'EverRest administration', title, description, action }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">{eyebrow}</p>
        <h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-3xl text-sm leading-6 text-stone">{description}</p>}
      </div>
      {action}
    </header>
  )
}

export function AdminMessage({ error, notice }) {
  return <>
    {error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
    {notice && <p className="mt-5 rounded-xl bg-sage-light p-4 text-sm text-forest" role="status">{notice}</p>}
  </>
}

export function FormField({ label, id, className = '', ...inputProps }) {
  return (
    <label htmlFor={id} className={`block text-sm font-semibold text-forest ${className}`}>
      {label}
      <input id={id} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-sm font-normal text-forest outline-none focus:border-forest" {...inputProps} />
    </label>
  )
}

export function SelectField({ label, id, className = '', children, ...selectProps }) {
  return (
    <label htmlFor={id} className={`block text-sm font-semibold text-forest ${className}`}>
      {label}
      <select id={id} className="mt-2 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-sm font-normal text-forest outline-none focus:border-forest" {...selectProps}>{children}</select>
    </label>
  )
}

export function TextAreaField({ label, id, className = '', ...inputProps }) {
  return (
    <label htmlFor={id} className={`block text-sm font-semibold text-forest ${className}`}>
      {label}
      <textarea id={id} className="mt-2 min-h-24 w-full rounded-xl border border-stone-light bg-white px-3 py-2 text-sm font-normal text-forest outline-none focus:border-forest" {...inputProps} />
    </label>
  )
}

export function EmptyState({ children }) {
  return <p className="rounded-2xl border border-dashed border-stone-light bg-ivory p-6 text-sm text-stone">{children}</p>
}

export function Pagination({ page, pageCount, onPageChange }) {
  if (pageCount < 2) return null
  return (
    <div className="mt-5 flex items-center justify-between gap-4 text-sm text-stone">
      <span>Page {page} of {pageCount}</span>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-full border border-stone-light px-4 py-2 disabled:opacity-40">Previous</button>
        <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="rounded-full border border-stone-light px-4 py-2 disabled:opacity-40">Next</button>
      </div>
    </div>
  )
}

export function ConfirmButton({ children, message, onConfirm, className = '', disabled = false }) {
  return <button type="button" disabled={disabled} className={`${className} disabled:cursor-not-allowed disabled:opacity-50`} onClick={() => { if (!disabled && window.confirm(message)) void onConfirm() }}>{children}</button>
}
