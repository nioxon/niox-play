<script setup>
import { ref, onMounted, computed } from 'vue'
import CmsService from '@/services/cms.service'
import { connectionState } from '@/store/api'
import { useAuth } from '@/store/useAuth'
import { buildEcosystemUrl, openEcosystemApp } from '@/utils/ecosystem'
import {
  FileText,
  ShieldCheck,
  ExternalLink,
  Sparkles,
  Ticket,
  Radio,
  Wifi,
  ChevronRight,
  Heart
} from 'lucide-vue-next'

const { user } = useAuth()
const takebusUrl = computed(() => buildEcosystemUrl('takebus'))
const foodHaltsUrl = computed(() => buildEcosystemUrl('takebus', '/food-halts'))
const creatorsUrl = computed(() => buildEcosystemUrl('creator'))
const adsUrl = computed(() => buildEcosystemUrl('ads'))

const launchApp = async (targetApp, path = '') => {
  await openEcosystemApp(targetApp, { path, user: user.value })
}

const pages = ref([])
const isLoading = ref(true)

const fetchPages = async () => {
  try {
    const list = await CmsService.getPages('nioxplayapp')
    pages.value = list || []
  } catch (err) {
    console.error('[Footer] Failed to load CMS pages for footer:', err)
  } finally {
    isLoading.value = false
  }
}

// Group pages dynamically
const companyPages = computed(() => {
  return pages.value.filter(p => {
    const slug = (p.slug || '').toLowerCase()
    return slug.includes('about') || slug.includes('contact') || slug.includes('company')
  })
})

const legalPages = computed(() => {
  return pages.value.filter(p => {
    const slug = (p.slug || '').toLowerCase()
    return slug.includes('privacy') || slug.includes('terms') || slug.includes('security')
  })
})

const travelPolicies = computed(() => {
  return pages.value.filter(p => {
    const slug = (p.slug || '').toLowerCase()
    return slug.includes('refund') || slug.includes('cancel') || slug.includes('insurance') || slug.includes('loan')
  })
})

const customPages = computed(() => {
  const handledIds = new Set([
    ...companyPages.value.map(p => p.id || p.slug),
    ...legalPages.value.map(p => p.id || p.slug),
    ...travelPolicies.value.map(p => p.id || p.slug)
  ])
  return pages.value.filter(p => !handledIds.has(p.id || p.slug))
})

onMounted(fetchPages)
</script>

<template>
  <footer class="hidden md:block relative z-10 bg-[#07080d] border-t border-white/10 text-slate-400 text-xs overflow-hidden mt-24">
    
    <!-- Ambient Glow Top Accent -->
    <div class="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 max-w-4xl h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent"></div>
    <div class="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-blue-600/5 blur-[120px] pointer-events-none"></div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      
      <!-- Top Ecosystem Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
        
        <!-- Brand & Vision (2 Cols on lg) -->
        <div class="lg:col-span-2 space-y-4">
          <router-link to="/" class="inline-flex items-center gap-2.5">
            <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-8 h-8 object-contain" />
            <img src="@/assets/logo/logo-text.png" alt="NIOX Play" class="h-5.5 object-contain" />
          </router-link>

          <p class="text-xs text-slate-400 leading-relaxed max-w-sm">
            India's Smart Transit &amp; Highway Media Network connecting luxury intercity buses with zero-buffering local Wi-Fi streaming, instant TakeBus ticketing, hygienic highway food stops, and creator monetization.
          </p>

          <!-- Badges & Connectivity Strip -->
          <div class="flex items-center gap-2 pt-2 flex-wrap">
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[10px] font-bold">
              <Wifi class="w-3 h-3 text-blue-400" />
              <span>Zero-Data Edge Streaming</span>
            </div>

            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10px] font-bold">
              <ShieldCheck class="w-3 h-3 text-emerald-400" />
              <span>Verified Legal CMS</span>
            </div>
          </div>
        </div>

        <!-- Column 1: Company & Platform -->
        <div class="space-y-3">
          <h4 class="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
            <span>Platform</span>
          </h4>
          <ul class="space-y-2 text-xs">
            <li v-for="item in companyPages" :key="item.slug">
              <router-link :to="`/page/${item.slug}`" class="hover:text-white transition flex items-center gap-1 group">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                <span>{{ item.title }}</span>
              </router-link>
            </li>
            <li>
              <a :href="takebusUrl" target="_blank" rel="noopener noreferrer" @click.prevent="launchApp('takebus')" class="hover:text-white transition flex items-center gap-1 group cursor-pointer">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                <span>TakeBus Travel Portal ↗</span>
              </a>
            </li>
            <li>
              <a :href="foodHaltsUrl" target="_blank" rel="noopener noreferrer" @click.prevent="launchApp('takebus', '/food-halts')" class="hover:text-white transition flex items-center gap-1 group cursor-pointer">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                <span>Highway Food Halts ↗</span>
              </a>
            </li>
          </ul>
        </div>

        <!-- Column 2: Legal & Compliance -->
        <div class="space-y-3">
          <h4 class="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
            <span>Legal &amp; Privacy</span>
          </h4>
          <ul class="space-y-2 text-xs">
            <li v-for="item in legalPages" :key="item.slug">
              <router-link :to="`/page/${item.slug}`" class="hover:text-white transition flex items-center gap-1 group">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                <span>{{ item.title }}</span>
              </router-link>
            </li>
            <li v-for="item in customPages" :key="item.slug">
              <router-link :to="`/page/${item.slug}`" class="hover:text-white transition flex items-center gap-1 group">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-purple-400 group-hover:translate-x-0.5 transition-transform" />
                <span>{{ item.title }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/delete-account" class="hover:text-red-300 text-red-400/90 transition flex items-center gap-1 group">
                <ChevronRight class="w-2.5 h-2.5 text-red-500/70 group-hover:text-red-400 group-hover:translate-x-0.5 transition-transform" />
                <span>Delete Account</span>
              </router-link>
            </li>
          </ul>
        </div>

        <!-- Column 3: Travel Protection & Protection -->
        <div class="space-y-3">
          <h4 class="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
            <span>Travel Protection</span>
          </h4>
          <ul class="space-y-2 text-xs">
            <li v-for="item in travelPolicies" :key="item.slug">
              <router-link :to="`/page/${item.slug}`" class="hover:text-white transition flex items-center gap-1 group">
                <ChevronRight class="w-2.5 h-2.5 text-slate-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
                <span>{{ item.title }}</span>
              </router-link>
            </li>
            <li>
              <a :href="creatorsUrl" target="_blank" rel="noopener noreferrer" @click.prevent="launchApp('creator')" class="hover:text-white transition flex items-center gap-1 group cursor-pointer">
                <Sparkles class="w-3 h-3 text-pink-400" />
                <span>Creator Studio ↗</span>
              </a>
            </li>
            <li>
              <a :href="adsUrl" target="_blank" rel="noopener noreferrer" @click.prevent="launchApp('ads')" class="hover:text-white transition flex items-center gap-1 group cursor-pointer">
                <Radio class="w-3 h-3 text-purple-400" />
                <span>NIOX Ads Portal ↗</span>
              </a>
            </li>
          </ul>
        </div>

      </div>

      <!-- Quick Pills for All Dynamic CMS Pages -->
      <div v-if="pages.length > 0" class="mt-10 pt-6 border-t border-white/5">
        <div class="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FileText class="w-3.5 h-3.5 text-blue-400" />
            <span>All Published Dynamic Policies &amp; Documentation:</span>
          </span>
          <a
            href="https://admin-app.test/cms-pages"
            target="_blank"
            class="text-[10px] font-bold text-slate-500 hover:text-blue-400 flex items-center gap-1 transition"
          >
            <span>Manage in Admin Console</span>
            <ExternalLink class="w-2.5 h-2.5" />
          </a>
        </div>
        
        <div class="flex items-center gap-2 flex-wrap">
          <router-link
            v-for="pageItem in pages"
            :key="pageItem.id || pageItem.slug"
            :to="`/page/${pageItem.slug}`"
            class="px-3 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 text-[11px] text-slate-300 hover:text-white transition flex items-center gap-1.5"
          >
            <span>{{ pageItem.title }}</span>
          </router-link>
        </div>
      </div>

      <!-- Bottom Bar -->
      <div class="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
        <p>
          © 2026 Nioxon Technology Private Limited. All rights reserved.
        </p>

        <div class="flex items-center gap-2">
          <span>Made with</span>
          <Heart class="w-3 h-3 text-red-500 fill-red-500" />
          <span>for Indian Transit Commuters &amp; Passengers</span>
        </div>
      </div>

    </div>
  </footer>
</template>
