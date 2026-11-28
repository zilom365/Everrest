import { Link } from 'react-router-dom'

const styles = {
  primary:
    'bg-forest text-paper hover:bg-forest-soft focus-visible:outline-forest',
  light:
    'bg-paper text-forest hover:bg-sage-light focus-visible:outline-paper',
  outline:
    'border border-forest/20 bg-transparent text-forest hover:border-forest hover:bg-forest/5 focus-visible:outline-forest',
}

export default function Button({
  children,
  variant = 'primary',
  to,
  href,
  className = '',
  ...props
}) {
  const classes = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${styles[variant]} ${className}`

  if (to) {
    return <Link className={classes} to={to} {...props}>{children}</Link>
  }

  if (href) {
    return <a className={classes} href={href} {...props}>{children}</a>
  }

  return <button className={classes} {...props}>{children}</button>
}
