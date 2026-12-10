// Temayı ilk boyamadan önce uygula (yanıp sönmeyi önler).
// <head> içinde senkron yüklenir; CSP satır içi script'e izin vermediği için ayrı dosyada.
try {
    var saved = JSON.parse(localStorage.getItem("endfocus_settings_v2") || "null");
    var theme = saved && saved.theme
        ? saved.theme
        : (window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.documentElement.dataset.theme = theme;
} catch (e) {
    /* localStorage kapalı: varsayılan koyu tema */
}
