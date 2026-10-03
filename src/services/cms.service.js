import axios from 'axios'
import { connectionState } from '../store/api'

// Resolve API Base dynamically:
// Local environment: https://nioxapi.test/api/v1 (or local server)
// Production & Native app: https://master-api.nioxon.cloud/api/v1
export const getCmsApiBase = () => {
  if (connectionState.isLocalBus && connectionState.apiBase && !connectionState.apiBase.includes('nioxplay.com')) {
    return connectionState.apiBase
  }

  if (typeof window !== 'undefined') {
    const isNative = Boolean(
      (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'ionic:'
    )
    if (isNative) {
      return 'https://master-api.nioxon.cloud/api/v1'
    }

    const host = window.location.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.test') ||
      host.endsWith('.local')
    ) {
      return 'https://nioxapi.test/api/v1'
    }

    if (host.includes('nioxplay.com') || host.includes('nioxon.cloud') || host.includes('nioxon.ink')) {
      return 'https://master-api.nioxon.cloud/api/v1'
    }
  }

  const envUrl = import.meta.env.VITE_NIOX_API_URL
  if (envUrl) return envUrl.replace(/\/+$/, '')

  return 'https://master-api.nioxon.cloud/api/v1'
}

// Built-in offline fallback data matching database seeds
const FALLBACK_PAGES = [
  {
    id: 1,
    slug: 'about-us',
    title: 'About NIOX Play & Transit Media Network',
    subtitle: 'Revolutionizing Long-Distance Bus Travel & Creator Entertainment',
    target_app: 'all',
    excerpt: 'Learn about NIOX Play edge technology and entertainment cloud.',
    category: 'Platform & Company',
    is_predefined: true,
    content: `<h2>About NIOX Play</h2>
<p>NIOX Play is India's leading Smart Transit &amp; Highway Media Platform connecting thousands of luxury passenger buses with zero-buffering local OTT streaming, instant ticketing, high-safety dining stoppages, and dynamic ad networks.</p>
<p>Our edge hardware nodes stream high-definition movies, original web series, and music directly over local bus Wi-Fi without consuming passenger cellular data.</p>
<h3>Our Core Transit Pillars:</h3>
<ul>
  <li><strong>Edge-First Zero-Data Streaming:</strong> High-speed in-bus entertainment without 4G/5G mobile data consumption.</li>
  <li><strong>TakeBus Transit Booking:</strong> Real-time seat reservation, verified halts, and instant digital boarding passes.</li>
  <li><strong>Highway Food & Halts:</strong> Curated highway dining stops with hygienic standards and passenger discounts.</li>
  <li><strong>Passenger Protection & Fintech:</strong> Instant travel loan credit and verified travel insurance on every trip.</li>
</ul>`
  },
  {
    id: 2,
    slug: 'privacy-policy',
    title: 'Privacy Policy & Data Security',
    subtitle: 'How we protect and govern your personal information',
    target_app: 'all',
    excerpt: 'Our complete privacy commitment and data handling practices.',
    category: 'Legal & Compliance',
    is_predefined: true,
    content: `<h2>Privacy Policy &amp; Data Security</h2>
<p>This Privacy Policy outlines how NIOX Play collects, utilizes, and protects passenger information across our mobile application, web portals, and transit entertainment hubs.</p>
<h3>1. Information We Collect</h3>
<p>We collect essential operational information including mobile phone number for OTP verification, travel booking details, and offline device identifier for edge streaming diagnostics.</p>
<h3>2. Data Security & Storage</h3>
<p>All sensitive communications are encrypted using TLS 1.3 cryptographic protocols. Payment transaction data is processed directly via RBI-authorized payment aggregators and is never stored on NIOX edge nodes.</p>
<h3>3. Contact Privacy Officer</h3>
<p>For inquiries regarding privacy, data deletion, or compliance, email: <strong>privacy@nioxplay.com</strong>.</p>`
  },
  {
    id: 3,
    slug: 'terms-of-service',
    title: 'Terms of Service & Platform Guidelines',
    subtitle: 'General terms governing the usage of NIOX Play applications',
    target_app: 'all',
    excerpt: 'Platform terms of service for all users.',
    category: 'Legal & Compliance',
    is_predefined: true,
    content: `<h2>Terms of Service &amp; Platform Guidelines</h2>
<p>By downloading, installing, or accessing NIOX Play mobile application or onboard bus portal, you agree to comply with these terms.</p>
<h3>1. License & Usage</h3>
<p>NIOX Play grants passengers a personal, revocable, non-exclusive license to stream entertainment media and access travel utility services during their journey.</p>
<h3>2. Content Copyright</h3>
<p>All cinematographic works, original shows, and music streamed via NIOX Play are licensed through verified content partners. Unauthorized recording or duplication is strictly prohibited.</p>`
  },
  {
    id: 4,
    slug: 'refund-cancellation-policy',
    title: 'Cancellation, Refund & Rescheduling Policy',
    subtitle: 'Fair and transparent refund rules for bus tickets and services',
    target_app: 'nioxplayapp',
    excerpt: 'Clear rules for ticket cancellations and auto-refunds.',
    category: 'Travel & Protection',
    is_predefined: true,
    content: `<h2>Cancellation, Refund &amp; Rescheduling Policy</h2>
<p>NIOX Play and TakeBus guarantee transparent, hassle-free cancellation and automated refund processing for all booked journeys.</p>
<h3>1. Cancellation Slabs</h3>
<ul>
  <li><strong>&gt; 24 Hours before departure:</strong> 90% refund of base fare.</li>
  <li><strong>12 to 24 Hours before departure:</strong> 70% refund of base fare.</li>
  <li><strong>2 to 12 Hours before departure:</strong> 50% refund of base fare.</li>
  <li><strong>Under 2 Hours:</strong> Non-refundable as seat cannot be reassigned.</li>
</ul>
<h3>2. Automated Instant Refund</h3>
<p>Refunds are credited back to the original payment source within 24 to 48 business hours via UPI / Netbanking / Credit Card.</p>`
  },
  {
    id: 5,
    slug: 'travel-insurance-policy',
    title: 'Travel Insurance Coverage & Claim Guidelines',
    subtitle: 'Complete protection guide for insured passengers',
    target_app: 'nioxplayapp',
    excerpt: 'Details on travel insurance coverage and fast-track claim settlement.',
    category: 'Travel & Protection',
    is_predefined: true,
    content: `<h2>Travel Insurance Coverage &amp; Claim Guidelines</h2>
<p>Travel with total peace of mind. Every insured passenger on NIOX Play is covered by leading IRDAI-registered insurance partners.</p>
<h3>Coverage Highlights:</h3>
<ul>
  <li><strong>Accidental Medical Expenses:</strong> Up to ₹3,00,000 for emergency hospitalization.</li>
  <li><strong>Personal Accident Cover:</strong> Up to ₹10,00,000 in unfortunate casualties.</li>
  <li><strong>Baggage Loss / Damage:</strong> Up to ₹10,000 for verified checked-in luggage in bus cargo hold.</li>
  <li><strong>Trip Delay / Alternative Transit:</strong> Up to ₹2,500 reimbursement if bus breaks down &gt; 3 hours.</li>
</ul>
<h3>24x7 Emergency Helpline</h3>
<p>Call toll-free: <strong>1800-NIOX-HELP</strong> or email <strong>claims@nioxplay.com</strong> with your PNR number.</p>`
  },
  {
    id: 6,
    slug: 'instant-loan-terms-faq',
    title: 'Travel Instant Loan & Pay-Later FAQ',
    subtitle: 'How to book tickets and dining on flexible 0% interest credit',
    target_app: 'nioxplayapp',
    excerpt: 'Frequently asked questions about instant travel loans and credit approval.',
    category: 'Travel & Protection',
    is_predefined: true,
    content: `<h2>Travel Instant Loan &amp; Pay-Later FAQ</h2>
<p>Never let financial constraints hold back your journey. NIOX Play offers instant, 100% digital paperless travel credit in partnership with RBI-regulated NBFCs.</p>
<h3>Key Frequently Asked Questions:</h3>
<ol>
  <li><strong>Who is eligible?</strong> Any passenger with a verified mobile number and valid Aadhaar/PAN.</li>
  <li><strong>What is the interest rate?</strong> 0% interest if repaid within 30 days of ticket booking.</li>
  <li><strong>How do I activate?</strong> Select "NIOX PayLater / Instant Loan" at ticket checkout and complete 60-second OTP KYC.</li>
  <li><strong>Can I use credit for highway meals?</strong> Yes, you can use approved NIOX Credit at certified TakeBus food halts.</li>
</ol>`
  }
]

class CmsService {
  constructor() {
    this.cache = new Map()
    this.listCache = null
  }

  createClient() {
    const baseURL = getCmsApiBase()
    return axios.create({
      baseURL,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      timeout: 8000
    })
  }

  /**
   * Fetch all published CMS pages for nioxplayapp & all
   */
  async getPages(targetApp = 'nioxplayapp', forceRefresh = false) {
    if (!forceRefresh && this.listCache && Array.isArray(this.listCache) && this.listCache.length > 0) {
      return this.listCache
    }

    try {
      const client = this.createClient()
      const response = await client.get('/pages', {
        params: { target_app: targetApp }
      })

      const data = response.data?.data || response.data || []
      if (Array.isArray(data) && data.length > 0) {
        this.listCache = data
        return data
      }
    } catch (err) {
      console.warn('[CmsService] API fetch failed, trying cloud fallback...', err?.message)
      
      // Fallback to cloud master API if local failed
      try {
        const cloudClient = axios.create({
          baseURL: 'https://master-api.nioxon.cloud/api/v1',
          timeout: 6000
        })
        const res = await cloudClient.get('/pages', { params: { target_app: targetApp } })
        const cloudData = res.data?.data || res.data || []
        if (Array.isArray(cloudData) && cloudData.length > 0) {
          this.listCache = cloudData
          return cloudData
        }
      } catch (cloudErr) {
        console.warn('[CmsService] Cloud fallback also failed, using bundled offline seeds:', cloudErr?.message)
      }
    }

    // Return bundled offline pages as high-reliability safety net
    this.listCache = FALLBACK_PAGES
    return FALLBACK_PAGES
  }

  /**
   * Fetch a single page by slug
   */
  async getPageBySlug(slug, forceRefresh = false) {
    const cleanSlug = String(slug || '').trim().toLowerCase()
    if (!cleanSlug) return null

    if (!forceRefresh && this.cache.has(cleanSlug)) {
      return this.cache.get(cleanSlug)
    }

    try {
      const client = this.createClient()
      const response = await client.get(`/pages/${cleanSlug}`)
      const page = response.data?.data || response.data
      if (page && page.content) {
        this.cache.set(cleanSlug, page)
        return page
      }
    } catch (err) {
      console.warn(`[CmsService] Failed to fetch page '${cleanSlug}' from primary API:`, err?.message)

      // Fallback to cloud master API
      try {
        const cloudClient = axios.create({
          baseURL: 'https://master-api.nioxon.cloud/api/v1',
          timeout: 6000
        })
        const res = await cloudClient.get(`/pages/${cleanSlug}`)
        const cloudPage = res.data?.data || res.data
        if (cloudPage && cloudPage.content) {
          this.cache.set(cleanSlug, cloudPage)
          return cloudPage
        }
      } catch (cloudErr) {
        console.warn(`[CmsService] Cloud fetch for '${cleanSlug}' failed:`, cloudErr?.message)
      }
    }

    // Match in bundled fallback
    const matched = FALLBACK_PAGES.find(p => p.slug === cleanSlug)
    if (matched) {
      this.cache.set(cleanSlug, matched)
      return matched
    }

    return null
  }
}

export default new CmsService()
