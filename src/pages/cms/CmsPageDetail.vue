<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CmsService from '@/services/cms.service'
import {
  FileText,
  ShieldCheck,
  ArrowLeft,
  Share2,
  Copy,
  Check,
  Clock,
  Eye,
  ExternalLink,
  ChevronRight,
  Info,
  Sparkles,
  RefreshCw,
  BookOpen
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()

const page = ref(null)
const allPages = ref([])
const isLoading = ref(true)
const isError = ref(false)
const copied = ref(false)

const currentSlug = computed(() => {
  return String(route.params.slug || route.path.replace(/^\/(page\/|pages\/)?/, '')).trim().toLowerCase()
})

const fetchPageData = async () => {
  isLoading.value = true
  isError.value = false

  try {
    const [fetchedPage, pagesList] = await Promise.all([
      CmsService.getPageBySlug(currentSlug.value),
      CmsService.getPages('nioxplayapp')
    ])

    if (fetchedPage) {
      page.value = fetchedPage
    } else {
      isError.value = true
    }

    allPages.value = pagesList || []
  } catch (err) {
    console.error('[CmsPageDetail] Failed to load CMS page:', err)
    isError.value = true
  } finally {
    isLoading.value = false
  }
}

const copyPageUrl = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2500)
  } catch {
    // Clipboard API unavailable
  }
}

const formatDate = (dateString) => {
  if (!dateString) return 'Updated recently'
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  } catch {
    return 'Updated recently'
  }
}

const getCategoryIcon = (slug) => {
  if (slug.includes('privacy') || slug.includes('security') || slug.includes('terms')) return ShieldCheck
  if (slug.includes('refund') || slug.includes('insurance') || slug.includes('loan')) return FileText
  return BookOpen
}

watch(
  () => route.params.slug,
  () => {
    fetchPageData()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
)

onMounted(() => {
  fetchPageData()
  window.scrollTo({ top: 0, behavior: 'smooth' })
})
</script>

<template>
  <div class="min-h-screen pt-20 md:pt-24 pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10">
    
    <!-- Breadcrumb & Top Bar -->
    <div class="flex items-center justify-between gap-4 mb-6">
      <button
        @click="router.back()"
        class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition text-xs font-semibold"
      >
        <ArrowLeft class="w-3.5 h-3.5" />
        <span>Back</span>
      </button>

      <div class="flex items-center gap-2">
        <button
          @click="copyPageUrl"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold transition"
          :title="copied ? 'Link Copied!' : 'Copy Page URL'"
        >
          <Check v-if="copied" class="w-3.5 h-3.5 text-emerald-400" />
          <Copy v-else class="w-3.5 h-3.5 text-slate-400" />
          <span>{{ copied ? 'Link Copied!' : 'Copy Link' }}</span>
        </button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="space-y-6 animate-pulse">
      <div class="h-10 bg-white/10 rounded-2xl w-3/4 max-w-xl"></div>
      <div class="h-5 bg-white/5 rounded-xl w-1/2"></div>
      <div class="grid grid-cols-1 lg:grid-cols-4 gap-8 pt-6">
        <div class="lg:col-span-3 space-y-4">
          <div class="h-64 bg-white/5 rounded-3xl"></div>
          <div class="h-40 bg-white/5 rounded-3xl"></div>
        </div>
        <div class="space-y-3">
          <div class="h-12 bg-white/5 rounded-2xl" v-for="i in 5" :key="i"></div>
        </div>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="isError || !page" class="bg-[#12141f]/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 sm:p-12 text-center max-w-2xl mx-auto my-12 shadow-2xl space-y-4">
      <div class="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
        <Info class="w-8 h-8" />
      </div>
      <h2 class="text-2xl font-black text-white">Policy Page Not Found</h2>
      <p class="text-sm text-slate-400">
        The requested legal document or CMS page <span class="font-mono text-blue-400">"{{ currentSlug }}"</span> could not be loaded. It may have been unpublished or moved.
      </p>
      <div class="pt-2 flex justify-center gap-3">
        <button
          @click="fetchPageData"
          class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-2 shadow-lg"
        >
          <RefreshCw class="w-4 h-4" />
          <span>Try Again</span>
        </button>
        <router-link
          to="/"
          class="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold border border-white/10 transition"
        >
          Return Home
        </router-link>
      </div>
    </div>

    <!-- Main Content Layout -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      
      <!-- Primary Article / Document View (8 Cols) -->
      <article class="lg:col-span-8 bg-[#10121b]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl relative overflow-hidden">
        
        <!-- Header Banner Glow -->
        <div class="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-blue-600/10 blur-[80px] pointer-events-none"></div>

        <!-- Meta Header -->
        <header class="border-b border-white/10 pb-6 mb-8 space-y-3">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-600/20 text-blue-400 border border-blue-500/30">
              Official Policy
            </span>
            <span v-if="page.is_predefined" class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Core Platform Policy
            </span>
            <span v-else class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
              Custom Page
            </span>
          </div>

          <h1 class="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight leading-tight">
            {{ page.title }}
          </h1>

          <p v-if="page.subtitle" class="text-sm sm:text-base text-slate-300 font-medium leading-relaxed">
            {{ page.subtitle }}
          </p>

          <div class="flex items-center gap-4 text-xs text-slate-400 pt-2 flex-wrap font-medium">
            <div class="flex items-center gap-1.5">
              <Clock class="w-3.5 h-3.5 text-slate-500" />
              <span>{{ formatDate(page.updated_at) }}</span>
            </div>
            <span class="text-slate-600">•</span>
            <div class="flex items-center gap-1.5">
              <Eye class="w-3.5 h-3.5 text-slate-500" />
              <span>{{ page.view_count || 1 }} views</span>
            </div>
            <span class="text-slate-600">•</span>
            <span class="text-emerald-400 flex items-center gap-1">
              <ShieldCheck class="w-3.5 h-3.5" />
              <span>Verified Legal Standard</span>
            </span>
          </div>
        </header>

        <!-- Document Body Content -->
        <div 
          class="cms-rendered-content text-slate-300 text-sm sm:text-base leading-relaxed space-y-4"
          v-html="page.content"
        ></div>

        <!-- Document Verification Footer -->
        <footer class="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div class="flex items-center gap-2">
            <div class="w-2 h-2 rounded-full bg-emerald-400"></div>
            <span>Published on NIOX Play Platform • Governed by NIOX Cloud Policies</span>
          </div>
          <button
            @click="copyPageUrl"
            class="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Share Document</span>
            <ExternalLink class="w-3 h-3" />
          </button>
        </footer>

      </article>

      <!-- Sidebar / Quick Navigator (4 Cols) -->
      <aside class="lg:col-span-4 space-y-6">
        
        <!-- Other Policies Card -->
        <div class="bg-[#10121b]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-5 shadow-xl">
          <div class="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h3 class="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <FileText class="w-4 h-4 text-blue-400" />
              <span>All Platform Documents</span>
            </h3>
            <span class="text-[10px] font-bold text-slate-500">{{ allPages.length }} Pages</span>
          </div>

          <nav class="space-y-1.5">
            <router-link
              v-for="item in allPages"
              :key="item.id || item.slug"
              :to="`/page/${item.slug}`"
              :class="[
                'p-3 rounded-2xl flex items-center justify-between text-xs font-bold transition group border',
                item.slug === currentSlug
                  ? 'bg-blue-600/20 text-white border-blue-500/40 shadow-sm'
                  : 'bg-white/[0.02] hover:bg-white/[0.06] text-slate-400 hover:text-white border-white/5 hover:border-white/15'
              ]"
            >
              <div class="flex items-center gap-2.5 min-w-0 pr-2">
                <component :is="getCategoryIcon(item.slug)" class="w-4 h-4 text-blue-400 shrink-0" />
                <span class="truncate">{{ item.title }}</span>
              </div>
              <ChevronRight class="w-3.5 h-3.5 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-transform shrink-0" />
            </router-link>
          </nav>
        </div>

        <!-- Trust & Security Highlights Badge -->
        <div class="p-5 rounded-3xl bg-gradient-to-br from-blue-950/40 via-[#10121b] to-purple-950/30 border border-blue-500/20 shadow-xl space-y-3">
          <div class="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
            <ShieldCheck class="w-5 h-5" />
          </div>
          <div>
            <h4 class="text-xs font-black text-white">Encrypted &amp; Transparent</h4>
            <p class="text-[11px] text-slate-400 mt-1 leading-relaxed">
              All transactions, tickets, and user streaming privacy are secured by enterprise TLS 1.3 cryptographic infrastructure.
            </p>
          </div>
        </div>

        <!-- Admin Management Link (For Authorized Staff) -->
        <div class="p-4 rounded-2xl bg-white/[0.02] border border-white/5 text-center">
          <p class="text-[10px] text-slate-500 font-medium">
            Managed via NIOX Admin Console
          </p>
          <a
            href="https://admin-app.test/cms-pages"
            target="_blank"
            class="text-[10px] font-bold text-blue-400 hover:underline inline-flex items-center gap-1 mt-1"
          >
            <span>https://admin-app.test/cms-pages</span>
            <ExternalLink class="w-2.5 h-2.5" />
          </a>
        </div>

      </aside>

    </div>

  </div>
</template>

<style>
/* Clean typography for rendered CMS HTML content in dark mode */
.cms-rendered-content h2 {
  font-size: 1.375rem;
  font-weight: 800;
  color: #ffffff;
  margin-top: 1.75rem;
  margin-bottom: 0.75rem;
  letter-spacing: -0.02em;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 0.5rem;
}

.cms-rendered-content h3 {
  font-size: 1.125rem;
  font-weight: 700;
  color: #f1f5f9;
  margin-top: 1.25rem;
  margin-bottom: 0.5rem;
}

.cms-rendered-content h4 {
  font-size: 1rem;
  font-weight: 700;
  color: #e2e8f0;
  margin-top: 1rem;
  margin-bottom: 0.25rem;
}

.cms-rendered-content p {
  margin-bottom: 1rem;
  line-height: 1.75;
  color: #cbd5e1;
}

.cms-rendered-content ul,
.cms-rendered-content ol {
  margin-top: 0.5rem;
  margin-bottom: 1.25rem;
  padding-left: 1.5rem;
  space-y: 0.5rem;
}

.cms-rendered-content ul {
  list-style-type: disc;
}

.cms-rendered-content ol {
  list-style-type: decimal;
}

.cms-rendered-content li {
  margin-bottom: 0.5rem;
  color: #cbd5e1;
  line-height: 1.6;
}

.cms-rendered-content strong {
  color: #ffffff;
  font-weight: 700;
}

.cms-rendered-content a {
  color: #60a5fa;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.cms-rendered-content a:hover {
  color: #93c5fd;
}

.cms-rendered-content blockquote {
  border-left: 4px solid #3b82f6;
  padding-left: 1rem;
  font-style: italic;
  color: #94a3b8;
  margin: 1.25rem 0;
}
</style>
