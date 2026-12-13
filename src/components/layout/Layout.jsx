import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'

export default function Layout() {
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const mainRef = useRef(null)

  useLayoutEffect(() => {
    const element = mainRef.current

    if (!element || reduceMotion) return

    // Homepage already has its own entrance animation
    if (location.pathname === '/') return

    if (typeof element.animate !== 'function') return

    const animation = element.animate(
      [
        {
          opacity: 0.65,
          transform: 'translateY(12px)',
        },
        {
          opacity: 1,
          transform: 'translateY(0px)',
        },
      ],
      {
        duration: 350,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    )

    return () => {
      animation.cancel()
    }
  }, [location.pathname, reduceMotion])

  return (
    <div className="min-h-screen bg-ivory">

      {/* Original Navbar */}

      <Navbar />

      {/* Animated Page Content */}

      <main ref={mainRef}>
        <Outlet />
      </main>

      {/* Original Footer */}

      <Footer />

    </div>
  )
}