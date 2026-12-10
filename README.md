# EndFocus — Vanilla JS Kanban & Pomodoro Odak Panosu

**EndFocus**, herhangi bir harici kütüphane veya framework kullanılmadan saf **HTML5, CSS3 ve Vanilla JavaScript (ES6+)** ile geliştirilmiş, sürükle-bırak destekli bir görev yönetim (Kanban) ve Pomodoro zamanlayıcı uygulamasıdır.

## Özellikler

### Pomodoro
* **İlerleme halkalı tam ekran zamanlayıcı:** Odak, kısa mola ve uzun mola modları; her modun kendi rengi var.
* **Pomodoro döngüsü:** Ayarlanabilir sayıda odak oturumundan sonra (varsayılan 4) otomatik uzun mola. Döngüdeki ilerleme halkanın içindeki noktalarla gösterilir.
* **Kaymayan sayaç:** Zamanlayıcı bitiş zaman damgasıyla çalışır. Arka plandaki sekmede kaymaz, sayfa yenilenince kaldığı yerden devam eder.
* **Bildirimler:** Toast mesajları, Web Audio API ile çalınan ses ve isteğe bağlı masaüstü bildirimi (Notification API).
* **Ayarlar penceresi:** Süreler, hazır şablonlar (25/5, 50/10, 90/15), molaları ve odak oturumlarını otomatik başlatma, ses ve günlük hedef.
* **Fullscreen API** ile gerçek tam ekran modu.

### Görev Panosu (Kanban)
* **Odak görevi:** Bir görevi odağa aldığında tamamlanan pomodorolar o göreve sayılır. Zamanlayıcı başlayınca görev otomatik olarak *Devam Edenler*'e taşınır.
* **HTML5 Drag & Drop:** Kartları kolonlar arasında taşıyabilir, kolon içinde sıralayabilirsin.
* Taşıma düğmeleri (← →) dokunmatik ekranlarda ve klavyeyle de çalışır.
* Çift tıklayarak görev başlığını düzenleme, silmeyi **geri alma**.
* Arama, öncelik filtresi ve tamamlananları toplu temizleme.
* Verileri **JSON olarak dışa / içe aktarma**.

### İstatistikler
* Bugünkü odak süresi, tamamlanan pomodorolar (günlük hedefe göre), bitirilen görevler ve gün serisi.
* Son 7 günün odak süresini gösteren grafik (üzerine gelince ayrıntılar görünür, ekran okuyucular için tablo karşılığı var).

### Arayüz
* Açık / koyu tema. İlk açılışta sistem tercihine uyar.
* Mobil uyumlu tasarım. `prefers-reduced-motion` ayarına uyar.
* Klavye kısayolları:

| Tuş | İşlev |
|---|---|
| `Boşluk` | Başlat / Duraklat |
| `R` | Sıfırla |
| `S` | Sonraki oturuma geç |
| `1` `2` `3` | Odak / Kısa mola / Uzun mola |
| `F` | Tam ekran |
| `T` | Tema |
| `N` | Yeni görev |
| `/` | Ara |
| `?` | Kısayol listesi |

## Teknik Notlar
* **Sıfır bağımlılık:** Ekstra paket veya derleme aracı gerektirmeden doğrudan tarayıcıda çalışır.
* **Kalıcı durum (`localStorage`):** Görevler, ayarlar, istatistikler ve zamanlayıcının durumu tarayıcıda saklanır. Eski sürümün ayarları otomatik olarak yeni biçime taşınır.
* **XSS koruması:** Kullanıcı girdileri DOM'a basılmadan önce kaçış karakterleriyle (`escapeHTML`) güvenli hale getirilir.

## Çalıştırma
`index.html` dosyasını herhangi bir modern web tarayıcısında açman yeterli.
