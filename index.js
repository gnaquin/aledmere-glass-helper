/* Aldermere Glass Helper
   - keeps the chat pinned to the newest message (sending, keyboard open/close)
   - shows an in-chat typing indicator while the model is generating */
(() => {
  'use strict';
  if (window.__amGlassHelper) return;
  window.__amGlassHelper = true;

  const NEAR = 160;       // px from bottom that counts as "following the chat"
  let stick = true;       // are we following the bottom?
  let chatEl = null;
  let typing = null;

  const isGenerating = () => {
    const b = document.getElementById('mes_stop');
    return !!b && getComputedStyle(b).display !== 'none';
  };

  let timers = [];
  let freezeUntil = 0;    // ignore scroll-position bookkeeping while the keyboard is animating

  const toBottom = () => {
    if (!chatEl) return;
    const target = chatEl.scrollHeight - chatEl.clientHeight;
    if (Math.abs(chatEl.scrollTop - target) > 2) chatEl.scrollTop = target;  // skip tiny corrections (they cause jitter)
  };

  // One debounced pass after things settle, plus one late safety pass. Replaces any pending ones.
  const toBottomSoon = (delays = [90, 380]) => {
    timers.forEach(clearTimeout);
    timers = delays.map(t => setTimeout(() => { if (stick) toBottom(); }, t));
  };

  const buildTyping = () => {
    const d = document.createElement('div');
    d.id = 'am-typing';
    d.innerHTML = '<span></span><span></span><span></span>';
    return d;
  };

  const placeTyping = () => {
    if (!chatEl) return;
    if (!typing) typing = buildTyping();
    if (chatEl.lastElementChild !== typing) chatEl.appendChild(typing);
  };

  const syncTyping = () => {
    placeTyping();
    const on = isGenerating();
    typing.classList.toggle('on', on);
    if (on) { stick = true; toBottomSoon(); }
  };

  // iOS pans the whole page when the keyboard opens, then ST resizes late: that is the "swing".
  // Pin the page to the visible area instead, and bail out automatically if the input would end up hidden.
  const setupViewportLock = () => {
    const vv = window.visualViewport;
    const touch = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
    if (!vv || !touch) return;
    const root = document.documentElement;
    let raf = 0;
    let disabled = false;
    let verifyTimer = 0;

    const sync = () => {
      raf = 0;
      if (disabled) return;
      root.style.setProperty('--am-vvh', vv.height + 'px');
      root.style.setProperty('--am-vvt', vv.offsetTop + 'px');
      if (window.scrollY) window.scrollTo(0, 0);
    };
    const schedule = () => { if (!raf && !disabled) raf = requestAnimationFrame(sync); };

    // Safety net: if the input bar is not inside the visible area once things settle, undo the lock.
    const verify = () => {
      const f = document.getElementById('form_sheld');
      if (!f || disabled) return;
      const r = f.getBoundingClientRect();
      if (r.bottom > vv.offsetTop + vv.height + 8) {
        disabled = true;
        root.classList.remove('am-lock');
        root.style.removeProperty('--am-vvh');
        root.style.removeProperty('--am-vvt');
      }
    };
    const verifySoon = () => { clearTimeout(verifyTimer); verifyTimer = setTimeout(verify, 700); };

    vv.addEventListener('resize', () => { schedule(); verifySoon(); });
    vv.addEventListener('scroll', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    root.classList.add('am-lock');
    sync();
  };

  const init = () => {
    chatEl = document.getElementById('chat');
    if (!chatEl) return false;
    document.body.classList.add('am-helper');

    chatEl.addEventListener('scroll', () => {
      if (Date.now() < freezeUntil) return;
      stick = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < NEAR;
    }, { passive: true });

    // New messages: always jump after your own message, follow others if you're at the bottom
    new MutationObserver(muts => {
      let added = false;
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n === typing || !(n instanceof HTMLElement) || !n.classList.contains('mes')) continue;
          added = true;
          if (n.getAttribute('is_user') === 'true') stick = true;
        }
      }
      placeTyping();
      if (added && stick) toBottomSoon();
    }).observe(chatEl, { childList: true });

    // Generation start/stop = the stop button showing/hiding
    const stop = document.getElementById('mes_stop');
    if (stop) {
      new MutationObserver(syncTyping).observe(stop, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    // Keyboard open/close: freeze the follow-state, then settle once
    const onViewport = () => { freezeUntil = Date.now() + 700; if (stick) toBottomSoon(); };
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onViewport);
    window.addEventListener('resize', onViewport);

    // Sending
    document.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('#send_but')) { stick = true; toBottomSoon(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'send_textarea') {
        stick = true; toBottomSoon();
      }
    });

    setupViewportLock();
    syncTyping();
    return true;
  };

  if (!init()) {
    const t = setInterval(() => { if (init()) clearInterval(t); }, 500);
  }
})();
