// Locks the whole site behind locked.html, where people leave their number to hear when it opens.
// TO UNLOCK THE SITE: change true to false on the next line, then push.
window.MAE_LOCKED = true;
// The team's private link (wearmae.co/?open=KEY) opens the site in that browser. Only the key's fingerprint is kept here.
window.MAE_OPEN = "3a2754964ac80f5b5b8d27df1310ff8bc09abde8ce39834b8e781384aaf98f22";
(function () {
  var onLock = /\/locked(\.html)?$/.test(location.pathname), open = false;
  try { open = localStorage.getItem("mae-open") === window.MAE_OPEN; } catch (e) { /* private mode */ }
  var shut = window.MAE_LOCKED && !open;
  if (shut === onLock) return;
  document.documentElement.style.display = "none";
  location.replace((shut ? "locked.html" : "index.html") + location.search);
})();
