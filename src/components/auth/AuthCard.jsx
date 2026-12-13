import { Link } from 'react-router-dom'

export default function AuthCard({
  title,
  description,
  children,
  footer,
}) {
  return (
    <section
      className="page-shell flex min-h-[70vh]
      items-center justify-center py-14 sm:py-20"
    >
      <div
        className="everrest-auth-card w-full max-w-lg
        rounded-[28px] bg-paper p-7
        shadow-[0_20px_70px_-45px_rgba(16,44,37,0.4)]
        sm:p-10"
      >
        <Link
          to="/"
          className="text-xs font-bold uppercase
          tracking-[0.2em] text-forest-soft"
        >
          EverRest
        </Link>

        <h1
          className="mt-4 font-display text-4xl
          tracking-[-0.04em] text-forest"
        >
          {title}
        </h1>

        {description && (
          <p className="mt-3 text-sm leading-6 text-stone">
            {description}
          </p>
        )}

        <div className="mt-7">
          {children}
        </div>

        {footer && (
          <div
            className="mt-7 border-t border-stone-light
            pt-5 text-sm text-stone"
          >
            {footer}
          </div>
        )}
      </div>
    </section>
  )
}