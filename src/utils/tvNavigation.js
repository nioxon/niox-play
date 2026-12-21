/**
 * Android TV & D-Pad Spatial Navigation Engine for NioxPlay.
 *
 * Automatically enables TV focus rings and directional ArrowUp/Down/Left/Right
 * focus traversal across rows, buttons, links, and modals when running on
 * Android TV (Leanback) or when a remote/keyboard D-pad is used.
 */

const TV_UA_REGEX = /\b(AndroidTV|GoogleTV|SMART-TV|SmartTV|AFT[A-Z0-9]+|MIBOX|BRAVIA|SHIELD)\b/i;

export function isTvDevice() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.NioxEdgeNetwork?.isAndroidTv?.()) return true;
  } catch {
    // Ignore bridge access errors on web
  }
  return TV_UA_REGEX.test(navigator.userAgent || '');
}

function getFocusableCandidates(scopeRoot) {
  const root = scopeRoot || document;
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([type="hidden"]):not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  const nodes = Array.from(root.querySelectorAll(selector));
  return nodes.filter((el) => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  });
}

function getActiveScopeRoot() {
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
  for (let i = dialogs.length - 1; i >= 0; i -= 1) {
    const rect = dialogs[i].getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return dialogs[i];
  }
  return document.body;
}

function findBestCandidate(currentEl, candidates, direction) {
  const cur = currentEl.getBoundingClientRect();
  const curCx = cur.left + cur.width / 2;
  const curCy = cur.top + cur.height / 2;

  let best = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === currentEl) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - curCx;
    const dy = cy - curCy;

    let primaryDist = 0;
    let secondaryDist = 0;
    let sameLaneBonus = 0;

    if (direction === 'ArrowRight') {
      if (dx <= 8) continue;
      primaryDist = dx;
      secondaryDist = Math.abs(dy);
      sameLaneBonus = secondaryDist < Math.max(cur.height, r.height) * 0.6 ? -180 : 0;
    } else if (direction === 'ArrowLeft') {
      if (dx >= -8) continue;
      primaryDist = -dx;
      secondaryDist = Math.abs(dy);
      sameLaneBonus = secondaryDist < Math.max(cur.height, r.height) * 0.6 ? -180 : 0;
    } else if (direction === 'ArrowDown') {
      if (dy <= 8) continue;
      primaryDist = dy;
      secondaryDist = Math.abs(dx);
    } else if (direction === 'ArrowUp') {
      if (dy >= -8) continue;
      primaryDist = -dy;
      secondaryDist = Math.abs(dx);
    }

    // Weight off-axis deviation heavily so horizontal rows stay horizontal and vertical moves pick aligned items
    const score = primaryDist + secondaryDist * 2.4 + sameLaneBonus;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

let initialized = false;

export function initTvNavigation(router) {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (isTvDevice()) {
    document.documentElement.classList.add('tv-mode');
  }

  const focusFirstMeaningfulElement = () => {
    const scope = getActiveScopeRoot();
    const mainScope = scope === document.body ? (document.querySelector('main') || document.body) : scope;
    let candidates = getFocusableCandidates(mainScope);
    if (!candidates.length) {
      candidates = getFocusableCandidates(document.body);
    }
    if (candidates.length > 0) {
      candidates[0].focus({ preventScroll: true });
    }
  };

  window.addEventListener('keydown', (e) => {
    const navKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!navKeys.includes(e.key)) return;

    document.documentElement.classList.add('tv-mode');

    const active = document.activeElement;
    const tag = active?.tagName?.toUpperCase() || '';

    // Allow Left/Right cursor movement inside text/number/password inputs
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      return;
    }
    if (tag === 'SELECT') return;

    // Preserve direct video player arrow shortcuts when no modal is open
    const scopeRoot = getActiveScopeRoot();
    const isModalOpen = scopeRoot !== document.body;
    const currentPath = router?.currentRoute?.value?.path || '';
    if (!isModalOpen && currentPath.startsWith('/watch')) {
      return;
    }

    const candidates = getFocusableCandidates(scopeRoot);
    if (!candidates.length) return;

    if (!active || active === document.body || !scopeRoot.contains(active)) {
      e.preventDefault();
      candidates[0].focus();
      candidates[0].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      return;
    }

    const next = findBestCandidate(active, candidates, e.key);
    if (next) {
      e.preventDefault();
      next.focus();
      next.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }, true);

  if (router?.afterEach) {
    router.afterEach((to) => {
      if (!document.documentElement.classList.contains('tv-mode')) return;
      if (to.path.startsWith('/watch')) return;
      setTimeout(focusFirstMeaningfulElement, 180);
    });
  }
}
