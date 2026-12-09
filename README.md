# FlipDrip — sneakerhead store (React)

npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/

Stack: Vite, React 19, React Router 7, Framer Motion, Lenis (smooth scroll).
Product photos: free-licence Unsplash images (unsplash.com/license), loaded from their CDN. No backend: cart, wishlist,
profile, addresses and orders are kept in localStorage.

- src/data/products.js         catalogue, sizes, promo codes (KICK10, VAULT500)
- src/components/Img.jsx        lazy photo with shimmer + fade-in, preload helper
- src/components/SmoothScroll.jsx Lenis provider and scroll lock for drawers
- src/components/HeroSlider.jsx 6-slide photo carousel (swipe, keys, autoplay)
- src/context/StoreContext.jsx  cart, wishlist, user, orders, toasts
- src/pages/                    Home, Shop, Product, Cart, Checkout, OrderSuccess,
                                Profile, Wishlist, Login, Brands, About, Help, 404

## Database (Supabase)
1. Put `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (see `.env.example`).
2. Supabase → SQL Editor → paste `supabase/setup.sql` → Run (creates tables, security rules, the order function, and loads products). Safe to re-run.
3. When you change prices/products in `src/data/products.js`, run `npm run db:seed-sql` and run `supabase/seed_products.sql` again.

Tables: profiles (one per account, auto-created), addresses, cart_items, wishlist_items, orders, order_items,
newsletter_subscribers, support_messages, activity_log (page views, searches, cart/wishlist actions, sign-ins…), products.
