export const inputClassName = 'mt-2 min-h-12 w-full rounded-xl border border-stone-light bg-white px-4 text-sm text-forest outline-none transition placeholder:text-stone/60 focus:border-forest focus:ring-2 focus:ring-sage/50'

export default function AuthField({ label, id, ...props }) {
  return (
    <label htmlFor={id} className="block text-sm font-semibold text-forest">
      {label}
      <input id={id} className={inputClassName} {...props} />
    </label>
  )
}
