import { createRouter, createWebHistory } from 'vue-router'
import axios from 'axios'
import Home from '@/pages/Home.vue'
import Details from '@/pages/movies/MovieDetails.vue'
import WatchMovie from '@/pages/movies/WatchMovie.vue'
import ShowDetails from '@/pages/shows/ShowDetails.vue'
import WatchShow from '@/pages/shows/WatchShow.vue'
import Search from '@/pages/Search.vue'
import MySpace from '@/pages/MySpace.vue'
import MovieLists from '@/pages/movies/MovieLists.vue'
import ShowLists from '@/pages/shows/ShowLists.vue'
import MasalaLists from '@/pages/masala/MasalaLists.vue'
import MasalaDetails from '@/pages/masala/MasalaDetails.vue'
import WatchMasala from '@/pages/masala/WatchMasala.vue'
import Login from '@/pages/auth/Login.vue'
import Signup from '@/pages/auth/Signup.vue'
import Watchlist from '@/pages/Watchlist.vue'
import Wallet from '@/pages/Wallet.vue'
import CmsPageDetail from '@/pages/cms/CmsPageDetail.vue'
import DeleteAccount from '@/pages/DeleteAccount.vue'
import { useAuth } from '@/store/useAuth'
import { getMasterApiBase, openEcosystemApp } from '@/utils/ecosystem'

const routes = [
  { path: '/', component: Home },
  { path: '/search', component: Search },
  { path: '/myspace', component: MySpace, meta: { requiresAuth: true } },
  { path: '/profile', component: MySpace, meta: { requiresAuth: true } },
  { path: '/downloads', component: MySpace, meta: { requiresAuth: true } },
  { path: '/wallet', component: Wallet, meta: { requiresAuth: true } },
  { path: '/movies', component: MovieLists },
  { path: '/series', component: ShowLists },
  { path: '/masala', component: MasalaLists },
  { path: '/movie/details/:id', component: Details },
  { path: '/watch-movie/:id', component: WatchMovie },
  { path: '/shows/details/:id', component: ShowDetails },
  { path: '/watch-show/:id', component: WatchShow },
  { path: '/masala/details/:id', component: MasalaDetails },
  { path: '/masala-show/:id', component: WatchMasala },
  { path: '/login', component: Login },
  { path: '/signup', component: Signup },
  { path: '/watchlist', component: Watchlist, meta: { requiresAuth: true } },
  
  // 🚌 TakeBus Travel Portal (forced external redirect to takebus.in / niox-tickets.test)
  { path: '/travel', component: Home, meta: { redirectTakeBusPath: '/' } },
  { path: '/travel/bus', component: Home, meta: { redirectTakeBusPath: '/' } },
  { path: '/travel/tickets', component: Home, meta: { redirectTakeBusPath: '/my-bookings' } },
  { path: '/travel/halts', component: Home, meta: { redirectTakeBusPath: '/food-halts' } },
  { path: '/travel/food', component: Home, meta: { redirectTakeBusPath: '/food-halts' } },

  // 📄 Dynamic CMS & Legal Policies Engine (Connected to Database & Admin API)
  { path: '/delete-account', component: DeleteAccount },
  { path: '/account-deletion', component: DeleteAccount },
  { path: '/page/:slug', component: CmsPageDetail },
  { path: '/pages/:slug', component: CmsPageDetail },
  { path: '/about-us', component: CmsPageDetail },
  { path: '/privacy-policy', component: CmsPageDetail },
  { path: '/terms-of-service', component: CmsPageDetail },
  { path: '/refund-cancellation-policy', component: CmsPageDetail },
  { path: '/travel-insurance-policy', component: CmsPageDetail },
  { path: '/instant-loan-terms-faq', component: CmsPageDetail }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0, behavior: 'smooth' }
  }
})

router.beforeEach(async (to, from, next) => {
  const { user, setUser, isAuthenticated } = useAuth()

  // 🔑 Intercept incoming Cross-App SSO Token
  const ssoToken = to.query.sso_token || to.query.token
  if (ssoToken && typeof ssoToken === 'string') {
    try {
      const res = await axios.get(`${getMasterApiBase()}/auth/sso/verify`, {
        headers: { Authorization: `Bearer ${ssoToken}` },
        timeout: 5000
      })
      const profile = res.data?.user || res.data?.data || res.data
      if (profile) {
        setUser({
          ...profile,
          user_id: profile.id || profile.user_id || 1,
          phone: profile.mobile || profile.phone || '',
          token: ssoToken
        })
      }
    } catch (e) {
      console.warn('NioxPlay SSO verification warning:', e)
    }
    const query = { ...to.query }
    delete query.sso_token
    delete query.token
    delete query.phone
    return next({ path: to.path === '/login' || to.path === '/signup' ? '/' : to.path, query, replace: true })
  }

  // 🚌 Force any /travel* navigation to TakeBus (takebus.in live / niox-tickets.test dev) with SSO
  if (to.path === '/travel' || to.path.startsWith('/travel/')) {
    const mappedPath = to.meta?.redirectTakeBusPath || (
      to.path.includes('tickets') ? '/my-bookings' : (to.path.includes('halts') || to.path.includes('food') ? '/food-halts' : '/')
    )
    await openEcosystemApp('takebus', { path: mappedPath, user: user.value, sameTab: true })
    return false
  }

  // 🔒 Require login for protected personal routes (/myspace, /profile, /downloads, /wallet, /watchlist)
  if (to.matched.some(record => record.meta?.requiresAuth) && !isAuthenticated.value) {
    return next({ path: '/login', query: { redirect: to.fullPath }, replace: true })
  }

  return next()
})

export default router