import axios from 'axios'
import { connectionState, ensureEdgeConnectivity, isLocalBusConnected } from '../store/api'

const isLocalEdgeHost = () => {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return (
    host === '192.168.1.2' ||
    host === '192.168.4.1' ||
    host.endsWith('.lan') ||
    host.endsWith('.local')
  )
}

// Resolve API Base dynamically:
// Local environment: https://nioxapi.test/api/v1 (or local server)
// Production & Native app: https://master-api.nioxon.cloud/api/v1
export const getCmsApiBase = () => {
  if (connectionState.isLocalBus && connectionState.apiBase && !connectionState.apiBase.includes('nioxplay.com')) {
    return connectionState.apiBase
  }

  if (typeof window !== 'undefined') {
    if (isLocalEdgeHost()) {
      return `${window.location.origin}/api/v1`
    }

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
      host.endsWith('.test')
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
<p><strong>Effective Date:</strong> January 1, 2026 | <strong>Last Updated:</strong> October 3, 2026</p>
<p>Welcome to <strong>NIOX Play</strong>, operated by <strong>NIOXON Technology Pvt. Ltd.</strong> (“we”, “us”, or “our”). We are dedicated to safeguarding your personal data, protecting your privacy, and operating with total transparency across all our digital applications, web portals, onboard transit entertainment systems, and services.</p>
<p>This Privacy Policy applies to our mobile application (<strong>NIOX Play</strong>), the <strong>TakeBus</strong> travel booking ecosystem, highway transit food halt services, and our zero-data in-bus edge streaming networks. This policy complies strictly with India’s <strong>Digital Personal Data Protection Act (DPDP Act, 2023)</strong> and <strong>Google Play Developer Data Safety &amp; Account Deletion Policies</strong>.</p>
<h3>1. Information We Collect</h3>
<p>We collect only the minimum necessary information required to deliver passenger entertainment, transit ticketing, and digital services:</p>
<ul>
  <li><strong>Account &amp; Profile Information:</strong> Registered mobile phone number (used for secure OTP login), full name, viewing profile preferences (Personal, Family, Kids), and optional profile avatars.</li>
  <li><strong>Transit &amp; Ticketing Details:</strong> Boarding and dropping stops, bus routes, seat numbers, PNR codes, ticket booking history, and digital boarding passes generated via TakeBus.</li>
  <li><strong>Device &amp; Streaming Diagnostics:</strong> Local in-bus Wi-Fi edge node connection state, device model, operating system version, and anonymized playback session telemetry to ensure zero-buffering streaming.</li>
  <li><strong>Transactions &amp; Loyalty Credits:</strong> NioxCoin rewards balance, daily streaming streaks, food halt dining vouchers, and transaction receipt identifiers. Payment credentials (card numbers, UPI PINs) are processed directly by RBI-licensed payment aggregators and are never stored on NIOX servers or bus edge hardware.</li>
</ul>
<h3>2. How We Use Your Data</h3>
<p>We use your information strictly for legitimate operational purposes:</p>
<ul>
  <li>To authenticate passengers via secure WhatsApp/SMS One-Time Passwords (OTP).</li>
  <li>To stream high-definition movies, web series, and music directly over local bus Wi-Fi without consuming cellular data.</li>
  <li>To issue TakeBus transit tickets, digital boarding QR passes, and seat allocations.</li>
  <li>To provide verified highway dining recommendations and food halt orders.</li>
  <li>To credit NioxCoin loyalty rewards and enable promotional redemptions.</li>
  <li>To detect fraud, prevent unauthorized access, and ensure network security.</li>
</ul>
<h3>3. Data Sharing &amp; Third-Party Disclosure</h3>
<p><strong>We do not sell, rent, or trade your personal data to third parties.</strong> Data is shared strictly on a need-to-know basis with:</p>
<ul>
  <li><strong>Bus Travel Partners &amp; Crew:</strong> Passenger names and seat numbers are shared solely for journey verification and manifest check-in.</li>
  <li><strong>Payment Gateways:</strong> RBI-authorized payment processors (e.g., Cashfree, Razorpay) for transaction settlement.</li>
  <li><strong>Licensed Insurance Providers:</strong> Passenger details required to activate optional travel insurance coverage under IRDAI guidelines.</li>
  <li><strong>Law Enforcement &amp; Statutory Bodies:</strong> Only when legally mandated under applicable Indian laws and court orders.</li>
</ul>
<h3>4. User Data &amp; Permanent Account Deletion (Google Play Compliance)</h3>
<p>In accordance with <strong>Google Play’s User Data &amp; Account Deletion Policy</strong> and the <strong>DPDP Act (2023)</strong>, every user has the absolute right to delete their account and request complete erasure of all associated personal data directly within the NIOX Play application or via the web.</p>
<h4>A. Step-by-Step In-App Account Deletion Guide</h4>
<ol>
  <li>Open the <strong>NIOX Play</strong> mobile application on your device.</li>
  <li>Tap the <strong>MySpace</strong> icon on the bottom navigation bar to open your profile.</li>
  <li>Select the <strong>Settings</strong> tab.</li>
  <li>Scroll down to the <strong>Danger Zone</strong> section at the bottom of the page.</li>
  <li>Tap the <strong>Delete Account</strong> button to open the confirmation screen.</li>
  <li>Review the data loss items and select the mandatory confirmation checkbox: <em>“I understand and confirm that I will permanently loose All Data History, Wishlist, NioxCoin, Booking history, and All Orders.”</em></li>
  <li>Tap <strong>Confirm &amp; Send OTP</strong>. A 4-digit verification code will be sent to your registered WhatsApp/SMS mobile number.</li>
  <li>Enter the verification code and tap <strong>Verify OTP &amp; Delete All Data</strong>.</li>
</ol>
<h4>B. What Data is Permanently Erased Upon Deletion?</h4>
<p>When you confirm deletion with OTP verification, the following data is <strong>immediately and irreversibly purged</strong> from all NIOX cloud servers and local edge databases:</p>
<ul>
  <li><strong>All Data History:</strong> Watch history, playback progress, authorized device histories, session logs, and Wi-Fi diagnostics.</li>
  <li><strong>Wishlist &amp; Saved Media:</strong> All saved movies, web series, and masala video clips in your personal library.</li>
  <li><strong>NioxCoin Wallet &amp; Rewards:</strong> All accumulated NioxCoins, rupee-equivalent credits, and daily claim streak multipliers.</li>
  <li><strong>Booking History &amp; Tickets:</strong> Past and upcoming TakeBus PNR records, seat allocations, and digital boarding QR passes.</li>
  <li><strong>All Orders &amp; Transactions:</strong> Highway food halt meal pre-orders, dining discount vouchers, and payment transaction logs.</li>
  <li><strong>Profile Credentials:</strong> Name, mobile phone number, email address, password hashes, and active authentication tokens.</li>
</ul>
<h4>C. Web &amp; Email Account Deletion Request (Without App)</h4>
<p>If you have uninstalled the application or cannot access your mobile device, you may submit a formal account and data deletion request online:</p>
<ul>
  <li><strong>Email Request:</strong> Send an email from your registered email address to <a href="mailto:privacy@nioxplay.com">privacy@nioxplay.com</a> with the subject line <em>“Account &amp; Data Deletion Request”</em> and your registered 10-digit mobile number.</li>
  <li><strong>Online Portal:</strong> Visit our official policy and request portal at <a href="https://nioxplay.com/privacy-policy" target="_blank">https://nioxplay.com/privacy-policy</a>.</li>
  <li><strong>Turnaround Time:</strong> Verification and permanent database erasure are executed within <strong>48 to 72 business hours</strong>, followed by a formal confirmation email/SMS.</li>
</ul>
<h3>5. Data Security &amp; Cryptographic Safeguards</h3>
<p>We deploy robust enterprise-grade safeguards to protect your personal information:</p>
<ul>
  <li>All data transmitted between your device and our servers is secured using <strong>TLS 1.3 cryptographic encryption</strong>.</li>
  <li>Access to production databases is strictly restricted through multi-factor authentication (MFA) and least-privilege role policies.</li>
  <li>Onboard bus hardware nodes do not store sensitive payment information or long-term passenger profiles.</li>
</ul>
<h3>6. Contact Us &amp; Grievance Redressal</h3>
<p>If you have questions, feedback, or complaints regarding this Privacy Policy or wish to exercise your data rights, contact our Data Protection &amp; Grievance Officer:</p>
<p><strong>Grievance Officer:</strong> Legal &amp; Privacy Operations Desk<br>
<strong>Company:</strong> NIOXON Technology Pvt. Ltd.<br>
<strong>Email:</strong> <a href="mailto:privacy@nioxplay.com">privacy@nioxplay.com</a> / <a href="mailto:support@nioxplay.com">support@nioxplay.com</a><br>
<strong>Registered Office:</strong> NIOXON Technology Campus, Gujarat &amp; Bangalore, India<br>
<strong>Platform Portal:</strong> <a href="https://nioxplay.com">https://nioxplay.com</a></p>`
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
    await ensureEdgeConnectivity().catch(() => false)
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
      if (!isLocalBusConnected() && !isLocalEdgeHost()) {
        console.warn('[CmsService] API fetch failed, trying cloud fallback...', err?.message)

        // Fallback to cloud master API only outside offline in-bus edge environments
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
    }

    // Return bundled offline pages as high-reliability safety net
    this.listCache = FALLBACK_PAGES
    return FALLBACK_PAGES
  }

  /**
   * Fetch a single page by slug
   */
  async getPageBySlug(slug, forceRefresh = false) {
    await ensureEdgeConnectivity().catch(() => false)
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
      if (!isLocalBusConnected() && !isLocalEdgeHost()) {
        console.warn(`[CmsService] Failed to fetch page '${cleanSlug}' from primary API:`, err?.message)

        // Fallback to cloud master API only outside offline in-bus edge environments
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
