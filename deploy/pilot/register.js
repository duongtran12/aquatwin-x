if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => console.warn("PWA offline page unavailable"));
}
