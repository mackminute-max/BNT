// Injected into the management page ahead of its own scripts. Everything Godot-specific
// on the management side lives here, so the management code itself is unchanged.
(() => {
  const inShell = () => typeof window.ipc?.postMessage === 'function';
  const saves = window.__bntDesktopSave;

  if (document.currentScript.hasAttribute('data-bootstrap')) {
    (async () => {
      try {
        window.__bntSaveNotice = await saves.boot();
        const reply = await fetch('/management', { signal: AbortSignal.timeout(15000) });
        if (!reply.ok) throw Error('The stable could not load.');
        const page = await reply.text();
        document.open();
        document.write(page);
        document.close();
      } catch (error) {
        document.body.textContent = 'Blood and Thunder could not open the stable. ' + error.message;
        const button = document.createElement('button');
        button.textContent = 'Retry';
        button.onclick = () => location.reload();
        document.body.append(' ', button);
        if (inShell()) window.ipc.postMessage(JSON.stringify({ type: 'storage-failed', message: error.message }));
      }
    })();
    return;
  }

  // Use the game's own music toggle and keep the stored choice across launches.
  try {
    const audio = JSON.parse(localStorage.getItem('bnt.audio.v1') ?? '{}');
    if (!localStorage.getItem('bnt.desktop.audio.v1')) {
      const legacyForcedMute = audio.muted === true && audio.musicMuted === true && audio.effectsMuted === true;
      localStorage.setItem('bnt.audio.v1', JSON.stringify({
        effectsMuted: true, musicMuted: true, ...audio, ...(legacyForcedMute ? { muted: false } : {}),
      }));
      localStorage.setItem('bnt.desktop.audio.v1', '1');
    }
  } catch {}

  function notice(text) {
    let banner = document.getElementById('desktop-save-notice');
    if (!banner) {
      banner = document.createElement('p');
      banner.id = 'desktop-save-notice';
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;bottom:0;left:1rem;padding:.65rem;background:#fff3db;color:#241709;z-index:2147483646';
      document.body.append(banner);
    }
    banner.textContent = text;
  }
  let hadError = false;
  async function mirror() {
    try {
      await saves.flush();
      if (hadError) notice('Desktop save written.');
      hadError = false;
    } catch (error) {
      hadError = true;
      notice('Desktop save could not be written. Retrying. ' + error.message);
    }
  }
  addEventListener('DOMContentLoaded', () => {
    if (window.__bntSaveNotice) notice(window.__bntSaveNotice);
    mirror();
    setInterval(mirror, 2000);
  });

  // The webview always draws above Godot, so the page fades itself out before Godot takes over.
  const curtain = document.createElement('div');
  curtain.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:2147483647';

  function send(message) {
    if (inShell()) window.ipc.postMessage(JSON.stringify(message));
    else fetch('/shell', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) });
  }

  // Broadcast popups (the Race Wrap-Up above all) wait until the player is back on the
  // management screen. The page may build them while the race is still showing.
  const hold = document.createElement('style');
  hold.textContent = '#wbnt{visibility:hidden !important}';

  function tellShell(message) {
    if (message.type === 'race-start' && inShell()) {
      document.head.append(hold);
      document.body.append(curtain);
      requestAnimationFrame(() => { curtain.style.opacity = '1'; });
      setTimeout(() => send(message), 400);
      return;
    }
    send(message);
  }

  let retry, practice;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  window.__bntSeam = {
    tellShell,
    flush: () => saves.flush(),
    async quit() {
      try {
        await saves.flush();
        send({ type: 'quit-ready' });
      } catch (error) {
        send({ type: 'quit-save-failed', message: error.message });
      }
    },
    holdWrapUp() { document.head.append(hold); },
    setRetry(handler) { retry = handler; },
    retry() { retry?.(); },
    setPractice(handler) { practice = handler; },
    practice(payload) { practice?.(payload); },
    // Uncover Wrap-Up after the management host closes its race screen.
    async resume(saved, arcade = false) {
      retry = practice = null;
      if (arcade) window.__BNT_ARCADE_MODE_HOST__?.menu();
      else document.querySelector(saved ? '#careerRaceContinue:not([hidden])' : '#careerRaceReturn')?.click();
      const deadline = Date.now() + 12000;
      while (document.querySelector('#careerRaceFrame') && Date.now() < deadline) await sleep(100);
      document.querySelector('#wbnt:not([aria-label*="Wrap-Up"]) .wbnt-close')?.click();
      curtain.style.opacity = '0';
      await sleep(400);
      curtain.remove();
      if (!document.querySelector('#careerRaceFrame')) {
        hold.remove();
        document.querySelector('#wbnt .wbnt-close')?.focus();
      }
      window.focus();
    },
  };

  // The management build owns A, B, D-pad, stick and its focus ring. Gate its
  // Gamepad API while Godot owns focus, and require release before handing back.
  const nativePads = navigator.getGamepads?.bind(navigator);
  let gameOwnsPad = false, waitForRelease = true;
  if (nativePads) navigator.getGamepads = () => {
    const pads = nativePads();
    if (gameOwnsPad || !document.hasFocus()) {
      waitForRelease = true;
      return [];
    }
    if (waitForRelease) {
      if ([...pads].some(pad => pad && (pad.buttons.some(button => button.pressed) ||
          pad.axes.slice(0, 2).some(axis => Math.abs(axis) > 0.45)))) return [];
      waitForRelease = false;
      // Let the game's existing gamepad navigator clear its previous edges.
      return pads;
    }
    return pads;
  };
  window.__bntSeam.setPadOwner = owns => {
    gameOwnsPad = owns;
    if (!owns) waitForRelease = true;
  };
  let backHeld = false;
  setInterval(() => {
    const pad = [...(nativePads?.() ?? [])].find(Boolean);
    const down = !!pad?.buttons[8]?.pressed;
    if (down && !backHeld && !gameOwnsPad && !waitForRelease && document.hasFocus()) {
      tellShell({ type: 'focus-godot' });
    }
    backHeld = down;
  }, 50);

  addEventListener('load', () => tellShell({ type: 'page-ready', ms: Math.round(performance.now()) }));
})();


