import { Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useStore } from './context/StoreContext'
import { AnimatePresence } from 'framer-motion'
import AnnouncementBar from './components/AnnouncementBar'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import Toasts from './components/Toasts'
import HelpBubble from './components/HelpBubble'
import Page from './components/Page'
import { useLenis } from './components/SmoothScroll'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { track } from './lib/track'
import Home from './pages/Home'
import Shop from './pages/Shop'
import Product from './pages/Product'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderSuccess from './pages/OrderSuccess'
import Profile from './pages/Profile'
import Wishlist from './pages/Wishlist'
import Login from './pages/Login'
import Brands from './pages/Brands'
import About from './pages/About'
import Help from './pages/Help'
import NotFound from './pages/NotFound'
import { Contact, Privacy, RefundPolicy, ShippingPolicy, Terms } from './pages/Legal'

// The admin portal is a separate bundle: shoppers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

export default function App() {
  const location = useLocation()
  const lenis = useLenis()
  const navType = useNavigationType()
  // Remember where each page was scrolled to, so Back lands where the shopper left off.
  const prevKey = useRef(location.key)
  const nav = useRef({ key: location.key, type: navType })
  nav.current = { key: location.key, type: navType }
  useLayoutEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])
  useLayoutEffect(() => {
    // The old page is still on screen here (it fades out first), so scrollY is still its position.
    if (prevKey.current !== location.key) sessionStorage.setItem('fd.scroll.' + prevKey.current, String(window.scrollY))
    prevKey.current = location.key
  }, [location.key])
  const jump = (y) => {
    if (!lenis) return window.scrollTo(0, y)
    lenis.resize() // Lenis caches the page height; refresh it or it clamps to the old page's.
    lenis.scrollTo(y, { immediate: true, force: true })
  }
  // Old page fades out first, then we jump (to the top, or back to the saved spot on Back/Forward).
  const toTop = () => {
    const { key, type } = nav.current
    const saved = type === 'POP' ? Number(sessionStorage.getItem('fd.scroll.' + key)) : 0
    if (!saved) return jump(0)
    // Wait until the restored page is tall enough to scroll that far.
    let tries = 0
    const go = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max >= saved || tries++ > 40) jump(Math.min(saved, Math.max(max, 0)))
      else requestAnimationFrame(go)
    }
    jump(0)
    requestAnimationFrame(go)
  }
  const wrap = (el) => <Page>{el}</Page>
  const navigate = useNavigate()
  const { toast } = useStore()
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1))
    if (h.get('error') || h.get('error_code')) {
      sessionStorage.setItem('fd.authError', h.get('error_code') || h.get('error'))
      history.replaceState(null, '', window.location.pathname)
      navigate('/login', { replace: true })
    } else if (h.get('type') === 'signup' && h.get('access_token')) {
      toast('Email confirmed. Welcome to FlipDrip 🎉')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { track('page_view', { referrer: document.referrer || null }) }, [location.pathname, location.search])
  if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) {
    return (
      <Suspense fallback={<div className="adm-boot"><span className="spinner" /></div>}>
        <AdminApp />
        <Toasts />
      </Suspense>
    )
  }
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <main>
        <AnimatePresence mode="wait" onExitComplete={toTop}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={wrap(<Home />)} />
            <Route path="/shop" element={wrap(<Shop />)} />
            <Route path="/product/:slug" element={wrap(<Product />)} />
            <Route path="/cart" element={wrap(<Cart />)} />
            <Route path="/checkout" element={wrap(<Checkout />)} />
            <Route path="/order/:id" element={wrap(<OrderSuccess />)} />
            <Route path="/profile" element={wrap(<Profile />)} />
            <Route path="/wishlist" element={wrap(<Wishlist />)} />
            <Route path="/login" element={wrap(<Login />)} />
            <Route path="/brands" element={wrap(<Brands />)} />
            <Route path="/about" element={wrap(<About />)} />
            <Route path="/help" element={wrap(<Help />)} />
            <Route path="/contact" element={wrap(<Contact />)} />
            <Route path="/shipping-policy" element={wrap(<ShippingPolicy />)} />
            <Route path="/refund-policy" element={wrap(<RefundPolicy />)} />
            <Route path="/terms" element={wrap(<Terms />)} />
            <Route path="/privacy" element={wrap(<Privacy />)} />
            <Route path="*" element={wrap(<NotFound />)} />
          </Routes>
        </AnimatePresence>
      </main>
      <Footer />
      <CartDrawer />
      <Toasts />
      <HelpBubble />
    </>
  )
}
