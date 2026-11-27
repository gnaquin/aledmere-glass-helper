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

  const toBottom = () => { if (chatEl) chatEl.scrollTop = chatEl.scrollHeight; };

  // Re-apply a few times so it also lands after the keyboard animation finishes
  const toBottomSoon = () => {
    [0, 80, 250, 500].forEach(t => setTimeout(() => { if (stick) toBottom(); }, t));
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

  const init = () => {
    chatEl = document.getElementById('chat');
    if (!chatEl) return false;
    document.body.classList.add('am-helper');

    chatEl.addEventListener('scroll', () => {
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

    // Keyboard open/close
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => { if (stick) toBottomSoon(); });
    }
    document.addEventListener('focusin', e => {
      if (e.target && e.target.id === 'send_textarea') toBottomSoon();
    });
    document.addEventListener('focusout', e => {
      if (e.target && e.target.id === 'send_textarea') toBottomSoon();
    });

    // Sending
    document.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('#send_but')) { stick = true; toBottomSoon(); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'send_textarea') {
        stick = true; toBottomSoon();
      }
    });

    syncTyping();
    return true;
  };

  if (!init()) {
    const t = setInterval(() => { if (init()) clearInterval(t); }, 500);
  }
})();
