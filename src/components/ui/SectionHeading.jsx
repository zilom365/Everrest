export default function SectionHeading({ eyebrow, title, description, light = false, align = 'left' }) {
  const alignment = align === 'center' ? 'mx-auto text-center' : ''

  return (
    <div className={`max-w-2xl ${alignment}`}>
      {eyebrow && <p className={`mb-4 text-xs font-bold uppercase tracking-[0.2em] ${light ? 'text-sage' : 'text-forest-soft'}`}>{eyebrow}</p>}
      <h2 className={`font-display text-4xl leading-[1.12] tracking-[-0.035em] sm:text-5xl ${light ? 'text-paper' : 'text-forest'}`}>{title}</h2>
      {description && <p className={`mt-5 text-base leading-7 sm:text-lg ${light ? 'text-paper/70' : 'text-stone'}`}>{description}</p>}
    </div>
  )
}
