# EndFocus — Vanilla JS Kanban & Pomodoro Odak Panosu

**EndFocus**, herhangi bir harici kütüphane veya framework kullanılmadan saf **HTML5, CSS3 ve Vanilla JavaScript (ES6+)** ile geliştirilmiş, sürükle-bırak destekli bir görev yönetim (Kanban) ve Pomodoro zamanlayıcı uygulamasıdır.

## Öne Çıkan Teknik Özellikler
* **Sıfır Bağımlılık (Zero-Dependency):** Ekstra paket veya derleme aracı gerektirmeden doğrudan tarayıcıda çalışır.
* **HTML5 Drag & Drop API:** Görev kartları *Yapılacaklar*, *Devam Edenler* ve *Tamamlananlar* kolonları arasında sürükle-bırak ile taşınabilir.
* **Kalıcı Durum Yönetimi (`localStorage`):** Sayfa yenilense veya tarayıcı kapatılsa bile görevler ve durumları tarayıcı hafızasında korunur.
* **Entegre Pomodoro Sayacı:** 25 dakikalık odak ve 5 dakikalık mola döngüleri dinamik sekme başlığı (`document.title`) güncellemeleriyle birlikte çalışır.
* **XSS Koruması:** Kullanıcı girdileri DOM'a basılmadan önce kaçış karakterleriyle (`escapeHTML`) güvenli hale getirilir.

## Çalıştırma
`index.html` dosyasını herhangi bir modern web tarayıcısında açmanız yeterlidir.
# EndFocus
