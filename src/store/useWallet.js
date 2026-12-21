import { ref, computed } from 'vue';
import axios from 'axios';
import { useAuth } from './useAuth';
import { connectionState, isLocalEdgeOrigin } from './api';

const nioxCoinBalance = ref(0);
const streakDay = ref(1);
const isClaimedToday = ref(false);
const isLoading = ref(false);
const isSyncing = ref(false);

const categoryBreakdown = ref([]);
const transactions = ref([]);

// Initialize from local storage cache or user profile
if (typeof window !== 'undefined') {
  const cachedBal = localStorage.getItem('niox_wallet_balance');
  if (cachedBal !== null && !isNaN(parseInt(cachedBal, 10))) {
    nioxCoinBalance.value = parseInt(cachedBal, 10);
  } else {
    try {
      const user = JSON.parse(localStorage.getItem('niox_user') || '{}');
      const userBal = user.wallet_balance ?? user.niox_coins ?? user.coins;
      if (userBal !== undefined && userBal !== null && !isNaN(parseInt(userBal, 10))) {
        nioxCoinBalance.value = parseInt(userBal, 10);
      }
    } catch {}
  }
}

export function useWallet() {
  const { user } = useAuth();

  const rupeeEquivalent = computed(() => (nioxCoinBalance.value / 10).toFixed(2));

  const passengerId = computed(() => {
    const phone = user.value?.phone || user.value?.mobile || '9693150417';
    return `NX-PASS-${phone.slice(-6)}-${user.value?.id || user.value?.user_id || '88'}`;
  });

  const getOfflineQueue = () => {
    try {
      return JSON.parse(localStorage.getItem('niox_offline_wallet_queue') || '[]');
    } catch {
      return [];
    }
  };

  const setOfflineQueue = (queue) => {
    localStorage.setItem('niox_offline_wallet_queue', JSON.stringify(queue));
  };

  /**
   * 🔄 Fetch real wallet details from API
   */
  const fetchWallet = async () => {
    const directBal = user.value?.wallet_balance ?? user.value?.niox_coins ?? user.value?.coins;
    if (directBal !== undefined && directBal !== null && !isNaN(parseInt(directBal, 10))) {
      nioxCoinBalance.value = parseInt(directBal, 10);
    }

    const token = user.value?.token;
    const phone = user.value?.phone || user.value?.mobile || '';

    if (!token && !phone) return;
    if (connectionState.isLocalBus || isLocalEdgeOrigin()) {
      return;
    }

    isLoading.value = true;
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (phone) headers['X-Passenger-Phone'] = phone;

      const res = await axios.get('https://master-api.nioxon.cloud/api/v1/passenger/auth/wallet', {
        params: phone ? { phone, mobile: phone } : {},
        headers,
        skipNetworkToast: true
      });
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        nioxCoinBalance.value = d.balance;
        streakDay.value = d.streak_day || 1;
        isClaimedToday.value = Boolean(d.is_claimed_today);
        if (d.category_breakdown) categoryBreakdown.value = d.category_breakdown;
        if (d.transactions?.length) transactions.value = d.transactions;
        localStorage.setItem('niox_wallet_balance', String(d.balance));
      }
    } catch (err) {
      console.log('[useWallet] Cloud wallet fallback to local cached ledger');
    } finally {
      isLoading.value = false;
    }
  };

  /**
   * 🎁 Claim Daily Streak Bonus
   */
  const claimDailyBonus = async () => {
    if (isClaimedToday.value) return { success: false, message: 'Already claimed today' };

    const token = user.value?.token;
    const phone = user.value?.phone || user.value?.mobile || '';

    const onLocalBus = connectionState.isLocalBus || isLocalEdgeOrigin();

    if ((token || phone) && !onLocalBus) {
      try {
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        if (phone) headers['X-Passenger-Phone'] = phone;

        const res = await axios.post('https://master-api.nioxon.cloud/api/v1/passenger/auth/wallet/claim-daily', {
          phone,
          mobile: phone
        }, {
          headers,
          skipNetworkToast: true
        });
        if (res.data?.success) {
          nioxCoinBalance.value = res.data.data.new_balance;
          streakDay.value = res.data.data.streak_day;
          isClaimedToday.value = true;
          localStorage.setItem('niox_wallet_balance', String(res.data.data.new_balance));
          await fetchWallet();
          return { success: true, message: res.data.message };
        }
      } catch (err) {
        console.log('[useWallet] Cloud claim deferred, buffering locally');
      }
    }

    // Local / Offline fallback claim
    const reward = 10 + (streakDay.value * 2);
    nioxCoinBalance.value += reward;
    streakDay.value = (streakDay.value % 7) + 1;
    isClaimedToday.value = true;
    localStorage.setItem('niox_wallet_balance', String(nioxCoinBalance.value));

    const newTxn = {
      id: `TXN-${Date.now().toString().slice(-5)}`,
      title: 'Daily Check-in Reward',
      category: 'Reward',
      type: 'earned',
      amount: reward,
      date: 'Just now',
      status: 'Completed',
      desc: `Day ${streakDay.value} daily check-in streak reward claimed`
    };
    transactions.value.unshift(newTxn);

    // Queue for sync if offline
    queueOfflineTransaction(newTxn);

    return { success: true, message: `🎉 Claimed +${reward} NioxCoins!` };
  };

  /**
   * 🎬 Record Ad Watch Profit Sharing Reward (+5 to +10 NioxCoins per ad view)
   */
  const recordAdWatchReward = (coins = 5, adTitle = 'Sponsored Ad Impression') => {
    nioxCoinBalance.value += coins;
    localStorage.setItem('niox_wallet_balance', String(nioxCoinBalance.value));

    const newTxn = {
      id: `TXN-${Date.now().toString().slice(-5)}`,
      title: 'Ad Watch Profit Share',
      category: 'Ad Profit Share',
      type: 'earned',
      amount: coins,
      date: 'Just now',
      status: 'Completed',
      desc: `Profit share earned from watching ${adTitle}`
    };

    transactions.value.unshift(newTxn);
    recalculateCategoryBreakdown();

    // Queue for sync
    queueOfflineTransaction(newTxn);
    syncOfflineQueue();
  };

  /**
   * 📦 Queue transaction for offline buffering
   */
  const queueOfflineTransaction = (txn) => {
    const queue = getOfflineQueue();
    queue.push(txn);
    setOfflineQueue(queue);
  };

  /**
   * ⚡ Flush and sync buffered offline transactions to Master Cloud
   */
  const syncOfflineQueue = async () => {
    const queue = getOfflineQueue();
    if (!queue.length || isSyncing.value) return;

    const token = user.value?.token;
    const phone = user.value?.phone || user.value?.mobile || '';

    // Check if we are on local bus offline mode
    if (connectionState.mode === 'LOCAL_BUS_EDGE' || connectionState.isLocalBus || isLocalEdgeOrigin()) {
      console.log('[WalletSync] In offline bus mode, buffering transactions.');
      return;
    }

    isSyncing.value = true;
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (phone) headers['X-Passenger-Phone'] = phone;

      const res = await axios.post('https://master-api.nioxon.cloud/api/v1/passenger/auth/wallet/sync-offline', {
        transactions: queue,
        events: queue,
        phone,
        mobile: phone
      }, {
        headers,
        skipNetworkToast: true
      });

      if (res.data?.success) {
        setOfflineQueue([]);
        console.log('[WalletSync] Successfully flushed offline transactions to cloud.');
        await fetchWallet();
      }
    } catch (err) {
      console.log('[WalletSync] Offline sync deferred:', err.message || err);
    } finally {
      isSyncing.value = false;
    }
  };

  const recalculateCategoryBreakdown = () => {
    const catTotals = {};
    let grandTotal = 0;
    transactions.value.forEach(t => {
      catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
      grandTotal += t.amount;
    });

    if (grandTotal === 0) grandTotal = 1;

    categoryBreakdown.value = Object.keys(catTotals).map(cat => ({
      category: cat,
      amount: catTotals[cat],
      percentage: Math.round((catTotals[cat] / grandTotal) * 100)
    }));
  };

  // Auto-sync listener on internet reconnection
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => syncOfflineQueue());
  }

  return {
    nioxCoinBalance,
    rupeeEquivalent,
    passengerId,
    streakDay,
    isClaimedToday,
    isLoading,
    isSyncing,
    categoryBreakdown,
    transactions,
    fetchWallet,
    claimDailyBonus,
    recordAdWatchReward,
    syncOfflineQueue
  };
}
