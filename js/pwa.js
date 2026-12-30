// pwa.js — Service worker registration, install prompt flow, and offline indicator
(() => {
  "use strict";

  const installBtn = document.getElementById("btn-install");
  const offlineBadge = document.getElementById("offline-badge");
  let deferredPrompt = null;

  function updateOnlineStatus() {
    if (!offlineBadge) return;
    offlineBadge.classList.toggle("hidden", navigator.onLine);
  }

  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  updateOnlineStatus();

  // Register Service Worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/service-worker.js").catch(() => {
        // Ignore registration failure on unsupported/insecure contexts
      });
    });
  }

  // Handle installability flow
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (installBtn && !isStandalone) {
      installBtn.classList.remove("hidden");
    }
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } finally {
        deferredPrompt = null;
        installBtn.classList.add("hidden");
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    if (installBtn) installBtn.classList.add("hidden");
  });
})();
