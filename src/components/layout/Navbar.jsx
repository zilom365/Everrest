import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useReducedMotion,
} from 'motion/react'
import { useAuth } from '../../context/AuthContext.jsx'

const MotionLink = motion.create(Link)

const navItems = [
  { label: 'Find a loved one', to: '/find' },
  { label: 'Cemetery map', to: '/cemeteries/map' },
  { label: 'Scan QR', to: '/scan' },
  { label: 'Our approach', to: '/#how-it-works' },
  { label: 'Membership', to: '/subscriptions' },
]

const buttonAnimation = {
  whileHover: {
    scale: 1.04,
    y: -2,
    boxShadow: '0px 7px 20px rgba(23,59,50,0.18)',
  },
  whileTap: {
    scale: 0.95,
    y: 0,
  },
  transition: {
    type: 'spring',
    stiffness: 400,
    damping: 25,
  },
}

const buttonStyle =
  'rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-forest-soft'

const mobileStyle =
  'rounded-xl px-3 py-3 text-sm font-medium text-forest transition-colors hover:bg-sage-light'

const accountStyle =
  'text-sm font-semibold text-forest transition-colors hover:text-forest-soft'

function Brand() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5"
      aria-label="EverRest home"
    >
      <motion.span
        whileHover={{
          scale: 1.12,
          rotate: 8,
        }}
        whileTap={{ scale: 0.92 }}
        transition={{
          type: 'spring',
          stiffness: 350,
          damping: 18,
        }}
        className="grid size-10 place-items-center
        rounded-full bg-forest text-sage-light"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-5"
          aria-hidden="true"
        >
          <path
            d="M12 20V8m0 7-5-4m5 1 5-5M6 20h12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d="M12 4c2.2 0 3.5 1.5 3.5 3.2-1.7.2-3.5-.8-3.5-3.2Zm0 2.5C9.8 6.5 8.5 8 8.5 9.7c1.7.2 3.5-.8 3.5-3.2Z"
            fill="currentColor"
          />
        </svg>
      </motion.span>

      <motion.span
        whileHover={{ x: 2 }}
        className="font-display text-[1.55rem]
        leading-none tracking-[-0.04em] text-forest"
      >
        EverRest
      </motion.span>
    </Link>
  )
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  const { user, isPlatformAdmin, signOut } = useAuth()

  const location = useLocation()
  const reduceMotion = useReducedMotion()

  async function handleSignOut() {
    await signOut()
    setMenuOpen(false)
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  function isCurrentPage(to) {
    if (to.includes('#')) {
      return location.pathname + location.hash === to
    }

    return location.pathname === to
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.header
        initial={
          reduceMotion
            ? false
            : { opacity: 0, y: -22 }
        }
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.45,
          ease: 'easeOut',
        }}
        className="relative z-20 border-b
        border-forest/8 bg-ivory/95 backdrop-blur"
      >
        <div
          className="page-shell flex h-[76px]
          items-center justify-between"
        >
          {/* Logo */}

          <Brand />

          {/* Desktop navigation */}

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-9 md:flex"
          >
            {navItems.map((item) => {
              const active = isCurrentPage(item.to)

              return (
                <motion.div
                  key={item.label}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{
                    type: 'spring',
                    stiffness: 400,
                    damping: 25,
                  }}
                >
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`
                      group relative inline-block py-2
                      text-sm font-medium
                      transition-colors duration-300
                      hover:text-forest
                      ${
                        active
                          ? 'text-forest'
                          : 'text-stone'
                      }
                    `}
                  >
                    {item.label}

                    {/* Animated underline */}

                    <span
                      className={`
                        absolute bottom-0 left-0
                        h-[2px] w-full
                        origin-left rounded-full
                        bg-forest
                        transition-transform
                        duration-300 ease-out
                        motion-reduce:transition-none
                        group-hover:scale-x-100
                        group-focus-visible:scale-x-100
                        ${
                          active
                            ? 'scale-x-100'
                            : 'scale-x-0'
                        }
                      `}
                    />
                  </Link>
                </motion.div>
              )
            })}
          </nav>

          {/* Desktop account section */}

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                {isPlatformAdmin && (
                  <MotionLink
                    to="/admin"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    className={accountStyle}
                  >
                    Admin
                  </MotionLink>
                )}

                <MotionLink
                  to="/profile"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  className={accountStyle}
                >
                  My account
                </MotionLink>

                <motion.button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className={buttonStyle}
                  {...buttonAnimation}
                >
                  Sign out
                </motion.button>
              </>
            ) : (
              <>
                <MotionLink
                  to="/login"
                  whileHover={{
                    scale: 1.04,
                    y: -2,
                  }}
                  whileTap={{ scale: 0.95 }}
                  className={`px-3 py-3 ${accountStyle}`}
                >
                  Sign in
                </MotionLink>

                <MotionLink
                  to="/register"
                  className={buttonStyle}
                  {...buttonAnimation}
                >
                  Create account
                </MotionLink>
              </>
            )}
          </div>

          {/* Mobile menu button */}

          <motion.button
            type="button"
            aria-label={
              menuOpen
                ? 'Close navigation menu'
                : 'Open navigation menu'
            }
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.9 }}
            className="grid size-11 place-items-center
            rounded-full border border-forest/15
            text-forest md:hidden"
          >
            <motion.span
              animate={{
                rotate: menuOpen ? 90 : 0,
              }}
              transition={{
                duration: 0.25,
              }}
            >
              {menuOpen ? (
                <X size={20} />
              ) : (
                <Menu size={20} />
              )}
            </motion.span>
          </motion.button>
        </div>

        {/* Animated mobile navigation */}

        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              key="mobile-menu"
              aria-label="Mobile navigation"
              initial={{
                opacity: 0,
                y: -12,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                y: -10,
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.22,
                ease: 'easeOut',
              }}
              className="absolute inset-x-0 top-full
              border-b border-forest/10 bg-ivory
              px-4 pb-5 pt-2 shadow-lg md:hidden"
            >
              <div className="page-shell flex flex-col gap-1">
                {navItems.map((item) => (
                  <motion.div
                    key={item.label}
                    initial={{
                      opacity: 0,
                      x: -12,
                    }}
                    animate={{
                      opacity: 1,
                      x: 0,
                    }}
                    whileTap={{ scale: 0.97 }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.2,
                    }}
                  >
                    <NavLink
                      to={item.to}
                      onClick={closeMenu}
                      className={`block ${mobileStyle} ${
                        isCurrentPage(item.to)
                          ? 'bg-sage-light'
                          : ''
                      }`}
                    >
                      {item.label}
                    </NavLink>
                  </motion.div>
                ))}

                {user ? (
                  <>
                    <Link
                      to="/profile"
                      onClick={closeMenu}
                      className={mobileStyle}
                    >
                      My account
                    </Link>

                    <Link
                      to="/my-subscription"
                      onClick={closeMenu}
                      className={mobileStyle}
                    >
                      My subscription
                    </Link>

                    {isPlatformAdmin && (
                      <Link
                        to="/admin"
                        onClick={closeMenu}
                        className={mobileStyle}
                      >
                        Administrator
                      </Link>
                    )}

                    <motion.button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className={`mt-2 text-center ${buttonStyle}`}
                      {...buttonAnimation}
                    >
                      Sign out
                    </motion.button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={closeMenu}
                      className={mobileStyle}
                    >
                      Sign in
                    </Link>

                    <MotionLink
                      to="/register"
                      onClick={closeMenu}
                      className={`mt-2 text-center ${buttonStyle}`}
                      {...buttonAnimation}
                    >
                      Create account
                    </MotionLink>
                  </>
                )}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>
    </MotionConfig>
  )
}