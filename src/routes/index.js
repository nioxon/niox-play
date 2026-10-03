import { createRouter, createWebHistory } from 'vue-router'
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
import BusBooking from '@/pages/travel/BusBooking.vue'
import MyTickets from '@/pages/travel/MyTickets.vue'
import FoodHalts from '@/pages/travel/FoodHalts.vue'
import CmsPageDetail from '@/pages/cms/CmsPageDetail.vue'

const routes = [
  { path: '/', component: Home },
  { path: '/search', component: Search },
  { path: '/myspace', component: MySpace },
  { path: '/profile', component: MySpace },
  { path: '/downloads', component: MySpace },
  { path: '/wallet', component: Wallet },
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
  { path: '/watchlist', component: Watchlist },
  
  // 🚌 TakeBus Travel & Transit Hub
  { path: '/travel', component: BusBooking },
  { path: '/travel/bus', component: BusBooking },
  { path: '/travel/tickets', component: MyTickets },
  { path: '/travel/halts', component: FoodHalts },
  { path: '/travel/food', component: FoodHalts },

  // 📄 Dynamic CMS & Legal Policies Engine (Connected to Database & Admin API)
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

export default router