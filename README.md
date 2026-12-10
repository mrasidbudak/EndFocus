# EndFocus — Vanilla JS Kanban & Pomodoro Odak Panosu

[![Lisans: AGPL v3](https://img.shields.io/badge/Lisans-AGPL%20v3-blue.svg)](LICENSE)

**Canlı:** [focus.endersoft.com.tr](https://focus.endersoft.com.tr)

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

Canlı sürüm Vercel'de statik site olarak yayınlanır (derleme adımı yok). Güvenlik başlıkları [vercel.json](vercel.json) dosyasında tanımlıdır.

### Geri bildirim formu (isteğe bağlı)
Uygulama içindeki geri bildirim formu, mesajları [api/feedback.js](api/feedback.js) sunucu fonksiyonu üzerinden [Resend](https://resend.com) ile e-posta olarak iletir. Ek paket gerektirmez. Vercel → Settings → Environment Variables bölümünde şunları tanımla:

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `RESEND_API_KEY` | Evet | Resend API anahtarı |
| `FEEDBACK_TO` | Evet | Mesajların gideceği e-posta adresi |
| `FEEDBACK_FROM` | Hayır | Gönderen adres. Varsayılan `EndFocus <onboarding@resend.dev>` (alan adı doğrulanmadan yalnızca Resend hesabının sahibine gönderebilir) |
| `ALLOWED_ORIGINS` | Hayır | Varsayılan dışında izin verilecek kökenler, virgülle ayrılmış (ör. kendi alan adın) |

Spam koruması: gizli tuzak alan, minimum doldurma süresi, köken kontrolü ve IP başına saatlik sınır.

## Lisans

Copyright (C) 2026 [EnderSoft](https://endersoft.com.tr)

EndFocus, [GNU Affero General Public License v3.0](LICENSE) (veya daha sonraki bir sürümü) ile lisanslanmış özgür bir yazılımdır. Özetle:

* Kodu kullanabilir, inceleyebilir, değiştirebilir ve dağıtabilirsin.
* Dağıttığın her kopyada telif bildirimini ve lisans metnini korumak zorundasın.
* Değiştirilmiş bir sürümü dağıtırsan **ya da web sitesi olarak yayınlarsan**, kaynak kodunu da aynı lisansla kullanıcılarına açmak zorundasın.
* Yazılım hiçbir garanti olmaksızın sunulur.

Bağlayıcı olan, [LICENSE](LICENSE) dosyasındaki tam metindir.

### Marka

“EndFocus” ve “EnderSoft” adları ile logoları EnderSoft'a aittir ve AGPL lisansının kapsamında **değildir** (AGPL-3.0, Madde 7e). Projeyi fork'layıp yayınlayabilirsin, ancak bu adları ve logoları kullanarak ürünün EnderSoft tarafından yapıldığı ya da desteklendiği izlenimini veremezsin. Kendi sürümünde farklı bir ad kullan.

