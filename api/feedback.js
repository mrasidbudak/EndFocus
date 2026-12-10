/*!
 * EndFocus — Copyright (C) 2026 EnderSoft — https://endersoft.com.tr
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * Geri bildirim uç noktası (Vercel Serverless Function) — POST /api/feedback
 *
 * Mesajı Resend API'si (https://resend.com) üzerinden e-posta olarak iletir.
 * Ek paket gerektirmez. Vercel ortam değişkenleri:
 *
 *   RESEND_API_KEY   (zorunlu)  Resend API anahtarı
 *   FEEDBACK_TO      (zorunlu)  Geri bildirimlerin gideceği e-posta adresi
 *   FEEDBACK_FROM    (isteğe bağlı) Gönderen; varsayılan "EndFocus <onboarding@resend.dev>"
 *                    (Resend'de alan adı doğrulanmadan yalnızca hesap sahibinin adresine gönderebilir)
 *   ALLOWED_ORIGINS  (isteğe bağlı) Virgülle ayrılmış izinli kökenler
 */

const DEFAULT_ORIGINS = ["https://focus.endersoft.com.tr"];
const TYPES = { oneri: "Öneri", hata: "Hata", diger: "Diğer" };
const MIN_FILL_MS = 3000;          // Formu 3 saniyeden hızlı gönderen büyük ihtimalle bottur
const RATE_LIMIT = 5;              // IP başına ...
const RATE_WINDOW_MS = 60 * 60 * 1000; // ... saatte en fazla 5 mesaj
const hits = new Map();            // Sunucu örneği yaşadıkça geçerli, en iyi çaba sınırlaması

function json(res, status, body) {
    res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.send(JSON.stringify(body));
}

function isAllowedOrigin(origin) {
    if (!origin) return false;
    const list = (process.env.ALLOWED_ORIGINS || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
    return [...DEFAULT_ORIGINS, ...list].includes(origin);
}

function rateLimited(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
    if (recent.length >= RATE_LIMIT) {
        hits.set(ip, recent);
        return true;
    }
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear(); // bellek sınırı
    return false;
}

const oneLine = (s) => String(s).replace(/[\r\n]+/g, " ").trim();

// Ortam değişkenine yanlışlıkla eklenen boşluk ve sarmalayan tırnakları temizle
// (ör. "EndFocus <geribildirim@...>" ya da sonda satır sonu)
function env(name) {
    const v = (process.env[name] || "").trim();
    return v.replace(/^(['"])(.*)\1$/, "$2").trim();
}

module.exports = async function handler(req, res) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return json(res, 405, { ok: false, error: "method_not_allowed" });
    }

    if (!isAllowedOrigin(req.headers.origin)) {
        return json(res, 403, { ok: false, error: "forbidden_origin" });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const type = TYPES[body.type] ? body.type : "diger";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const elapsed = Number(body.elapsed);

    // Bot tuzakları: gizli alan dolu ya da form çok hızlı gönderildi → sessizce "başarılı" de
    if (body.website || !Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
        return json(res, 200, { ok: true });
    }

    if (message.length < 10 || message.length > 2000) {
        return json(res, 400, { ok: false, error: "invalid_message" });
    }
    if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return json(res, 400, { ok: false, error: "invalid_email" });
    }

    const ip = oneLine(req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
    if (rateLimited(ip)) {
        return json(res, 429, { ok: false, error: "rate_limited" });
    }

    const apiKey = env("RESEND_API_KEY");
    const to = env("FEEDBACK_TO");
    if (!apiKey || !to) {
        console.error("feedback: RESEND_API_KEY veya FEEDBACK_TO tanımlı değil");
        return json(res, 503, { ok: false, error: "not_configured" });
    }

    const preview = oneLine(message).slice(0, 60);
    const payload = {
        from: env("FEEDBACK_FROM") || "EndFocus <onboarding@resend.dev>",
        to: [to],
        subject: `[EndFocus] ${TYPES[type]}: ${preview}${message.length > 60 ? "…" : ""}`,
        text: [
            `Tür: ${TYPES[type]}`,
            `Yanıt adresi: ${email || "(verilmedi)"}`,
            `Tarih: ${new Date().toISOString()}`,
            "",
            message
        ].join("\n")
    };
    if (email) payload.reply_to = email;

    try {
        const r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        if (!r.ok) {
            const raw = await r.text();
            let reason = "unknown";
            try { reason = JSON.parse(raw).name || reason; } catch { /* JSON değil */ }
            // Tam mesaj yalnızca Vercel loglarına (adres içerebilir); istemciye sadece hata türü
            console.error("feedback: Resend hatası", r.status, raw, "| from:", payload.from);
            return json(res, 502, { ok: false, error: "send_failed", reason, status: r.status });
        }
        return json(res, 200, { ok: true });
    } catch (err) {
        console.error("feedback: istek başarısız", err);
        return json(res, 502, { ok: false, error: "send_failed", reason: "network_error" });
    }
};
