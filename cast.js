/* cast.js · Play It Cool: play on a TV or speaker.
   A small frosted icon in the top-right corner of the stage opens the phone's own picker:
   iPhone → AirPlay (Sonos with AirPlay 2, Apple TV, AirPlay TVs) · Android Chrome → Cast (Chromecast, Google TV, Cast TVs and speakers).
   The icon only appears where the phone offers one of the two. Bluetooth needs no icon: a paired speaker plays like any other app.
   Loaded by about.js, so the player's page file stays untouched. */
(() => {
  "use strict";
  const player = document.querySelector("audio.player");
  const stage = document.querySelector(".stage");
  if (!player || !stage || document.querySelector(".cast-btn")) return;

  const airplay = !!window.WebKitPlaybackTargetAvailabilityEvent && typeof player.webkitShowPlaybackTargetPicker === "function";
  const cast = !airplay && "remote" in player && player.remote && typeof player.remote.prompt === "function";
  if (!airplay && !cast) return;   // this phone offers neither: no icon, nothing that does nothing

  const css = document.createElement("style");
  css.textContent = `
  .cast-btn { position: absolute; top: 3cqw; right: 3cqw; z-index: 5; width: 11cqw; height: 11cqw; padding: 0; border-radius: 2.4cqw; display: grid; place-items: center; cursor: pointer;
    background: #ffffff26; -webkit-backdrop-filter: blur(2.5cqw) saturate(1.3); backdrop-filter: blur(2.5cqw) saturate(1.3);
    border: 2px solid #ffffffa0; box-shadow: 0 0 3.5cqw -.6cqw #ffffffa0, inset 0 0 2.4cqw #ffffff40; transition: opacity .3s, transform .08s; }
  .cast-btn:active { transform: translateY(.6cqw); }
  .cast-btn svg { width: 58%; height: 58%; fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 .8cqw #fff8); }
  .cast-btn.dim { opacity: .45; }
  .cast-btn.on { border-color: #fff; box-shadow: 0 0 4cqw 0 #ffcc00, inset 0 0 2.4cqw #ffcc0060; }
  .cast-btn.on svg { stroke: #ffcc00; filter: drop-shadow(0 0 1cqw #ffcc00); }
  .cast-btn.wait svg { animation: cast-wait 1s ease-in-out infinite alternate; }
  @keyframes cast-wait { to { opacity: .3; } }
  body.show .cast-btn { opacity: 0; pointer-events: none; }
  .cast-msg { position: absolute; left: 6cqw; right: 6cqw; top: 16cqw; z-index: 6; padding: 3cqw 4cqw; border-radius: 3cqw; color: #fff; font-size: 3.3cqw; line-height: 1.35;
    text-align: center; text-transform: none; letter-spacing: .01em; background: #0b0614e6; border: 1px solid #ffffff60; opacity: 0; pointer-events: none; transition: opacity .3s; }
  .cast-msg.on { opacity: 1; }`;
  document.head.append(css);

  // AirPlay: a screen with a triangle under it · Cast: a screen with waves in the corner
  const ICON = airplay
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1"/><path d="M12 15l5 6H7z"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 16.1A5 5 0 0 1 5.9 20M2 12.05A9 9 0 0 1 9.95 20M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 20h.01"/></svg>';
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "cast-btn";
  btn.setAttribute("aria-label", airplay ? "Play on a TV or speaker (AirPlay)" : "Play on a TV or speaker (Cast)");
  btn.innerHTML = ICON;
  const msg = document.createElement("div"); msg.className = "cast-msg"; msg.setAttribute("role", "status");
  stage.append(btn, msg);
  // only on the Play page: on Songs and Video the corner belongs to their own keys
  const playKey = document.querySelector('.nav button[data-p="0"]');
  const onPlay = () => { btn.style.visibility = !playKey || playKey.getAttribute("aria-current") === "true" ? "" : "hidden"; };
  if (playKey) new MutationObserver(onPlay).observe(playKey, { attributes: true, attributeFilter: ["aria-current"] });
  onPlay();
  let msgTimer;
  const say = (text, ms = 5000) => { msg.textContent = text; msg.classList.add("on"); clearTimeout(msgTimer); msgTimer = setTimeout(() => msg.classList.remove("on"), ms); };

  if (airplay) {
    player.setAttribute("x-webkit-airplay", "allow");
    btn.hidden = true;   // shows up when an AirPlay TV or speaker is on the network
    player.addEventListener("webkitplaybacktargetavailabilitychanged", e => { btn.hidden = e.availability !== "available"; });
    player.addEventListener("webkitcurrentplaybacktargetiswirelesschanged", () => {
      const on = !!player.webkitCurrentPlaybackTargetIsWireless;
      btn.classList.toggle("on", on);
      say(on ? "Playing on the AirPlay TV or speaker." : "Back on the phone.", 3000);
    });
    btn.addEventListener("click", () => { try { player.webkitShowPlaybackTargetPicker(); } catch { say("AirPlay did not open. Try again with a song playing."); } });
  } else {
    const r = player.remote;
    // Chrome tells whether this song can go to a Cast device. Songs that live only inside the phone may not.
    const watch = () => r.watchAvailability(a => btn.classList.toggle("dim", !a)).catch(() => {});
    watch(); player.addEventListener("loadedmetadata", () => { r.cancelWatchAvailability().catch(() => {}); watch(); });
    r.addEventListener("connecting", () => { btn.classList.add("wait"); say("Connecting…", 3000); });
    r.addEventListener("connect", () => { btn.classList.remove("wait"); btn.classList.add("on"); say("Playing on the Cast TV or speaker.", 3000); });
    r.addEventListener("disconnect", () => { btn.classList.remove("wait", "on"); say("Back on the phone.", 3000); });
    btn.addEventListener("click", () => {
      if (!player.currentSrc) { say("Pick a song first, then tap here to play it on a TV or speaker."); return; }
      r.prompt().catch(e => {
        btn.classList.remove("wait");
        if (e && e.name === "NotFoundError") say("No Cast TV or speaker found. They need to be on the same Wi-Fi as the phone.");
        else if (e && e.name === "NotSupportedError") say("This song lives only on your phone, and Cast can't reach it. Use Bluetooth, or PLAY ON at home with the EPIC HOME box.", 8000);
        else if (e && e.name !== "AbortError" && e.name !== "NotAllowedError") say("Cast did not start: " + (e.message || e.name));   // closing the picker is not an error
      });
    });
  }
})();
