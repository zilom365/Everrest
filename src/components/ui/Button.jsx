import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'

const MotionLink = motion.create(Link)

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
  disabled = false,
  ...props
}) {
  const reduceMotion = useReducedMotion()

  const classes = `
    inline-flex min-h-12 items-center justify-center
    gap-2 rounded-full px-6 py-3
    text-sm font-semibold
    transition-colors duration-200
    focus-visible:outline
    focus-visible:outline-2
    focus-visible:outline-offset-2
    disabled:cursor-not-allowed
    disabled:opacity-50
    ${styles[variant]}
    ${className}
  `

  const animationProps =
    disabled || reduceMotion
      ? {}
      : {
          whileHover: {
            scale: 1.035,
            y: -3,
            boxShadow: '0px 8px 22px rgba(23, 59, 50, 0.18)',
          },

          whileTap: {
            scale: 0.96,
            y: 0,
          },

          transition: {
            type: 'spring',
            stiffness: 400,
            damping: 25,
          },
        }

  if (to) {
    return (
      <MotionLink
        to={to}
        className={classes}
        {...animationProps}
        {...props}
      >
        {children}
      </MotionLink>
    )
  }

  if (href) {
    return (
      <motion.a
        href={href}
        className={classes}
        {...animationProps}
        {...props}
      >
        {children}
      </motion.a>
    )
  }

  return (
    <motion.button
      className={classes}
      disabled={disabled}
      {...animationProps}
      {...props}
    >
      {children}
    </motion.button>
  )
}