/*!
 * EndFocus — Pomodoro & Kanban odak panosu
 * Copyright (C) 2026 EnderSoft — https://endersoft.com.tr
 * Kaynak kodu: https://github.com/mrasidbudak/EndFocus
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use strict";

/* =========================================================
   EndFocus — Pomodoro & Kanban (Vanilla JS, sıfır bağımlılık)
   ========================================================= */

// ---------- YARDIMCILAR ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function load(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function store(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* depolama dolu ya da kapalı: sessizce geç */
    }
}

function clamp(value, min, max, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

function dateKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function formatTime(totalSeconds) {
    const s = Math.max(0, totalSeconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
}

function formatMinutes(min) {
    if (min < 60) return `${min} dk`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} sa ${m} dk` : `${h} sa`;
}

function isTyping(el) {
    return el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

function uid() {
    return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------- DURUM & DEPOLAMA ----------
const KEYS = {
    tasks: "endfocus_tasks_v1",
    settings: "endfocus_settings_v2",
    legacySettings: "endfocus_timer_settings_v1",
    stats: "endfocus_stats_v1",
    timer: "endfocus_timer_state_v1",
    ui: "endfocus_ui_v1"
};

const DEFAULT_SETTINGS = {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    sound: true,
    notifications: false,
    autoMoveTask: true,
    dailyGoal: 8,
    theme: "dark"
};

function loadSettings() {
    const saved = load(KEYS.settings, null);
    if (saved) return { ...DEFAULT_SETTINGS, ...saved };
    // v1 ayarlarından geçiş
    const legacy = load(KEYS.legacySettings, null);
    if (legacy) {
        return {
            ...DEFAULT_SETTINGS,
            focusMinutes: legacy.focusMinutes ?? DEFAULT_SETTINGS.focusMinutes,
            shortBreakMinutes: legacy.breakMinutes ?? DEFAULT_SETTINGS.shortBreakMinutes
        };
    }
    const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches;
    return { ...DEFAULT_SETTINGS, theme: prefersLight ? "light" : "dark" };
}

// İlk ziyarette (tarayıcıda kayıt yoksa) gösterilen tanıtım görevleri.
// Kullanıcı bunları silebilir; bir kez değişiklik yapıldığında kendi listesi saklanır.
const SAMPLE_TASKS = [
    { id: "t-1", title: "Bu kartı tutup “Devam Edenler” kolonuna sürükle", priority: "high", status: "todo" },
    { id: "t-2", title: "Başlığı düzenlemek için çift tıkla", priority: "medium", status: "todo" },
    { id: "t-3", title: "Hedef simgesiyle bu göreve odaklan, sonra yukarıdan Başlat'a bas", priority: "high", status: "in-progress" },
    { id: "t-4", title: "Bitirdiğin görevler burada toplanır. Örnekleri silip kendi görevlerini ekle", priority: "low", status: "done" }
];

function normalizeTask(t) {
    return {
        id: String(t.id || uid()),
        title: String(t.title || "").slice(0, 200),
        priority: ["low", "medium", "high"].includes(t.priority) ? t.priority : "medium",
        status: ["todo", "in-progress", "done"].includes(t.status) ? t.status : "todo",
        pomodoros: Number.isFinite(t.pomodoros) ? t.pomodoros : 0,
        createdAt: t.createdAt || Date.now(),
        completedAt: t.completedAt || null
    };
}

let settings = loadSettings();
let tasks = (load(KEYS.tasks, null) || SAMPLE_TASKS).map(normalizeTask);
let stats = load(KEYS.stats, {});
let ui = { activeTaskId: null, filter: "all", ...load(KEYS.ui, {}) };

const saveTasks = () => store(KEYS.tasks, tasks);
const saveSettings = () => store(KEYS.settings, settings);
const saveStats = () => store(KEYS.stats, stats);
const saveUI = () => store(KEYS.ui, { activeTaskId: ui.activeTaskId, filter: ui.filter });

function todayStats() {
    const key = dateKey();
    if (!stats[key]) stats[key] = { focusMinutes: 0, pomodoros: 0, tasksDone: 0 };
    return stats[key];
}

// ---------- TEMA ----------
const btnTheme = $("#btn-theme");

function applyTheme() {
    document.documentElement.dataset.theme = settings.theme;
    $("use", btnTheme).setAttribute("href", settings.theme === "dark" ? "#i-sun" : "#i-moon");
    $$('meta[name="theme-color"]').forEach(m => m.setAttribute("content", settings.theme === "dark" ? "#0f1012" : "#f6f5f2"));
}

function toggleTheme() {
    settings.theme = settings.theme === "dark" ? "light" : "dark";
    saveSettings();
    applyTheme();
}

btnTheme.addEventListener("click", toggleTheme);

// ---------- BİLDİRİMLER (TOAST) ----------
const toastStack = $("#toast-stack");

function toast(message, { action, onAction, duration = 4000 } = {}) {
    const el = document.createElement("div");
    el.className = "toast";
    const text = document.createElement("span");
    text.textContent = message;
    el.appendChild(text);

    if (action) {
        const btn = document.createElement("button");
        btn.className = "toast-action";
        btn.textContent = action;
        btn.addEventListener("click", () => {
            onAction?.();
            dismiss();
        });
        el.appendChild(btn);
    }

    toastStack.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));

    const timer = setTimeout(dismiss, duration);
    function dismiss() {
        clearTimeout(timer);
        el.classList.remove("show");
        el.addEventListener("transitionend", () => el.remove(), { once: true });
        setTimeout(() => el.remove(), 400);
    }
}

// ---------- SES ----------
let audioCtx = null;

function playChime() {
    if (!settings.sound) return;
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const now = audioCtx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            const t = now + i * 0.18;
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(0.25, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(t);
            osc.stop(t + 1);
        });
    } catch {
        /* ses desteklenmiyor */
    }
}

function desktopNotify(title, body) {
    if (!settings.notifications || !("Notification" in window)) return;
    if (Notification.permission === "granted" && document.visibilityState !== "visible") {
        new Notification(title, { body, silent: true });
    }
}

// ---------- POMODORO ZAMANLAYICI ----------
const MODES = {
    focus: { label: "Odaklanma zamanı", short: "Odak" },
    short: { label: "Kısa mola", short: "Kısa Mola" },
    long: { label: "Uzun mola", short: "Uzun Mola" }
};

const heroEl = $("#pomodoro-section");
const timerDisplay = $("#timer-display");
const timerLabel = $("#timer-label");
const ringProgress = $("#ring-progress");
const sessionDots = $("#session-dots");
const btnToggle = $("#btn-toggle");
const btnToggleText = $("#btn-toggle-text");
const RING_LENGTH = 2 * Math.PI * 92;
const BASE_TITLE = document.title;
ringProgress.style.strokeDasharray = RING_LENGTH;

function modeDuration(mode) {
    const min = mode === "focus" ? settings.focusMinutes
        : mode === "short" ? settings.shortBreakMinutes
        : settings.longBreakMinutes;
    return min * 60;
}

// Zamanlayıcı bitiş zaman damgasıyla çalışır: arka plan sekmelerinde kaymaz,
// sayfa yenilense bile kaldığı yerden devam eder.
const savedTimer = load(KEYS.timer, null);
const timer = {
    mode: "focus",
    running: false,
    endTime: 0,
    remaining: modeDuration("focus"),
    total: modeDuration("focus"),
    cycle: 0,
    ...(savedTimer || {})
};
let tickHandle = null;

const saveTimer = () => store(KEYS.timer, timer);

function currentRemaining() {
    return timer.running ? Math.max(0, Math.ceil((timer.endTime - Date.now()) / 1000)) : timer.remaining;
}

function renderTimer() {
    const remaining = currentRemaining();
    const text = formatTime(remaining);
    timerDisplay.textContent = text;
    timerDisplay.classList.toggle("long-format", remaining >= 3600);

    const progress = timer.total > 0 ? 1 - remaining / timer.total : 0;
    ringProgress.style.strokeDashoffset = RING_LENGTH * (1 - progress);

    // Zamanlayıcı hiç başlamamışsa asıl başlık kalsın (arama motorları da bunu görür)
    if (!timer.running && remaining === timer.total) {
        document.title = BASE_TITLE;
        return;
    }
    const active = getActiveTask();
    const prefix = timer.running ? "▶" : "❚❚";
    document.title = `${prefix} ${text} · ${MODES[timer.mode].short}${active ? " — " + active.title : ""} | EndFocus`;
}

function renderTimerChrome() {
    heroEl.dataset.mode = timer.mode;
    heroEl.classList.toggle("is-running", timer.running);
    timerLabel.textContent = MODES[timer.mode].label;

    $$(".pill").forEach(p => {
        const on = p.dataset.mode === timer.mode;
        p.classList.toggle("active", on);
        p.setAttribute("aria-selected", on);
    });

    $("use", btnToggle).setAttribute("href", timer.running ? "#i-pause" : "#i-play");
    btnToggleText.textContent = timer.running ? "Duraklat" : (currentRemaining() < timer.total ? "Devam" : "Başlat");
    btnToggle.setAttribute("aria-label", timer.running ? "Duraklat" : "Başlat");

    // Uzun molaya kadar oturum noktaları
    const n = settings.longBreakInterval;
    const filled = timer.mode === "long" ? n : timer.cycle % n;
    sessionDots.innerHTML = "";
    for (let i = 0; i < n; i++) {
        const dot = document.createElement("span");
        dot.className = "sdot" + (i < filled ? " filled" : "") + (i === filled && timer.mode === "focus" ? " current" : "");
        sessionDots.appendChild(dot);
    }
    sessionDots.title = `Uzun molaya ${Math.max(0, n - filled)} odak oturumu kaldı`;

    renderTimer();
}

function startTicking() {
    stopTicking();
    tickHandle = setInterval(() => {
        renderTimer();
        if (currentRemaining() <= 0) completeSession();
    }, 250);
}

function stopTicking() {
    clearInterval(tickHandle);
    tickHandle = null;
}

function startTimer() {
    if (timer.running) return;
    if (timer.remaining <= 0) timer.remaining = timer.total;
    timer.endTime = Date.now() + timer.remaining * 1000;
    timer.running = true;

    // Odak başlarken seçili görevi "Devam Edenler"e taşı
    if (timer.mode === "focus" && settings.autoMoveTask) {
        const active = getActiveTask();
        if (active && active.status === "todo") {
            setTaskStatus(active, "in-progress");
            saveTasks();
            renderBoard();
        }
    }

    // Tarayıcı ses politikası: AudioContext'i kullanıcı etkileşimi sırasında aç
    if (settings.sound && !audioCtx) {
        try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* yok */ }
    }

    startTicking();
    saveTimer();
    renderTimerChrome();
}

function pauseTimer() {
    if (!timer.running) return;
    timer.remaining = currentRemaining();
    timer.running = false;
    stopTicking();
    saveTimer();
    renderTimerChrome();
}

function toggleTimer() {
    timer.running ? pauseTimer() : startTimer();
}

function resetTimer() {
    timer.running = false;
    stopTicking();
    timer.total = modeDuration(timer.mode);
    timer.remaining = timer.total;
    saveTimer();
    renderTimerChrome();
}

function setMode(mode, { autoStart = false } = {}) {
    timer.mode = mode;
    if (mode === "long" && timer.cycle % settings.longBreakInterval !== 0) {
        // Kullanıcı elle uzun mola seçtiyse döngü burada tamamlanmış sayılır
        timer.cycle = 0;
    }
    resetTimer();
    if (autoStart) startTimer();
}

function nextMode() {
    if (timer.mode !== "focus") return "focus";
    return timer.cycle > 0 && timer.cycle % settings.longBreakInterval === 0 ? "long" : "short";
}

function completeSession({ skipped = false, silent = false } = {}) {
    stopTicking();
    timer.running = false;
    const finished = timer.mode;

    if (!skipped && finished === "focus") {
        const minutes = Math.round(timer.total / 60);
        const day = todayStats();
        day.focusMinutes += minutes;
        day.pomodoros += 1;
        saveStats();

        const active = getActiveTask();
        if (active) {
            active.pomodoros += 1;
            saveTasks();
            renderBoard();
        }
        renderStats();
    }

    if (finished === "focus") timer.cycle += 1;
    if (finished === "long") timer.cycle = 0;

    const upcoming = nextMode();

    if (!skipped && !silent) {
        playChime();
        const msg = finished === "focus"
            ? (upcoming === "long" ? "Harika iş! Uzun bir molayı hak ettin." : "Odak oturumu tamamlandı. Kısa bir mola ver.")
            : "Mola bitti. Yeni bir odak turuna hazır mısın?";
        toast(msg);
        desktopNotify("EndFocus", msg);
        checkGoal(finished);
    }

    const auto = !skipped && (upcoming === "focus" ? settings.autoStartFocus : settings.autoStartBreaks);
    timer.mode = upcoming;
    timer.total = modeDuration(upcoming);
    timer.remaining = timer.total;
    saveTimer();
    renderTimerChrome();
    if (auto) startTimer();
}

function checkGoal(finished) {
    if (finished !== "focus") return;
    if (todayStats().pomodoros === settings.dailyGoal) {
        setTimeout(() => toast(`🎯 Günlük hedefine ulaştın: ${settings.dailyGoal} pomodoro!`, { duration: 6000 }), 600);
    }
}

$$(".pill").forEach(p => p.addEventListener("click", () => setMode(p.dataset.mode)));
btnToggle.addEventListener("click", toggleTimer);
$("#btn-reset").addEventListener("click", resetTimer);
$("#btn-skip").addEventListener("click", () => completeSession({ skipped: true }));

// ---------- TAM EKRAN ----------
const btnFullscreen = $("#btn-fullscreen");

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        heroEl.requestFullscreen?.().catch(() => toast("Tam ekran bu tarayıcıda kullanılamıyor."));
    } else {
        document.exitFullscreen();
    }
}

btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", () => {
    const on = Boolean(document.fullscreenElement);
    $("use", btnFullscreen).setAttribute("href", on ? "#i-shrink" : "#i-expand");
    btnFullscreen.title = on ? "Tam ekrandan çık (F)" : "Tam ekran (F)";
});

// ---------- AKTİF (ODAK) GÖREV ----------
const currentTaskEl = $("#current-task");
const currentTaskText = $("#current-task-text");
const btnClearTask = $("#btn-clear-task");

function getActiveTask() {
    return tasks.find(t => t.id === ui.activeTaskId) || null;
}

function setActiveTask(id) {
    ui.activeTaskId = ui.activeTaskId === id ? null : id;
    saveUI();
    renderActiveTask();
    renderBoard();
    if (ui.activeTaskId) {
        toast("Görev odağa alındı. Pomodorolar bu göreve sayılacak.");
    }
}

function renderActiveTask() {
    const active = getActiveTask();
    if (!active && ui.activeTaskId) {
        ui.activeTaskId = null;
        saveUI();
    }
    currentTaskEl.classList.toggle("has-task", Boolean(active));
    currentTaskText.textContent = active ? active.title : "Odaklanmak için panodan bir görev seç";
    btnClearTask.hidden = !active;
    renderTimer();
}

btnClearTask.addEventListener("click", () => setActiveTask(ui.activeTaskId));

// ---------- KANBAN ----------
const STATUSES = ["todo", "in-progress", "done"];
const PRIORITY_LABELS = { high: "Yüksek", medium: "Orta", low: "Düşük" };
const taskForm = $("#task-form");
const taskTitleInput = $("#task-title");
const searchInput = $("#task-search");

function setTaskStatus(task, newStatus) {
    if (task.status === newStatus) return;
    const day = todayStats();
    if (newStatus === "done") {
        task.completedAt = Date.now();
        day.tasksDone += 1;
    } else if (task.status === "done") {
        if (task.completedAt && dateKey(new Date(task.completedAt)) === dateKey()) {
            day.tasksDone = Math.max(0, day.tasksDone - 1);
        }
        task.completedAt = null;
    }
    task.status = newStatus;
    saveStats();
    renderStats();

    if (newStatus === "done" && task.id === ui.activeTaskId) {
        ui.activeTaskId = null;
        saveUI();
        renderActiveTask();
    }
}

function matchesFilters(task) {
    const q = searchInput.value.trim().toLocaleLowerCase("tr");
    if (q && !task.title.toLocaleLowerCase("tr").includes(q)) return false;
    if (ui.filter !== "all" && task.priority !== ui.filter) return false;
    return true;
}

function useIcon(name) {
    return `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
}

function createCard(task) {
    const card = document.createElement("article");
    card.className = `task-card prio-${task.priority}`;
    if (task.id === ui.activeTaskId) card.classList.add("is-active");
    card.draggable = true;
    card.dataset.id = task.id;
    card.tabIndex = 0;

    const idx = STATUSES.indexOf(task.status);
    const pomoBadge = task.pomodoros > 0
        ? `<span class="pomo-badge" title="${task.pomodoros} pomodoro harcandı">${useIcon("i-clock")}${task.pomodoros}</span>`
        : "";

    card.innerHTML = `
        <div class="task-top">
            <span class="priority-tag priority-${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
            ${pomoBadge}
            <div class="card-actions">
                ${task.status !== "done" ? `<button class="card-btn" data-act="focus" title="${task.id === ui.activeTaskId ? "Odaktan çıkar" : "Bu göreve odaklan"}" aria-label="Bu göreve odaklan">${useIcon("i-target")}</button>` : ""}
                <button class="card-btn" data-act="edit" title="Düzenle" aria-label="Düzenle">${useIcon("i-edit")}</button>
                <button class="card-btn danger" data-act="delete" title="Sil" aria-label="Sil">${useIcon("i-trash")}</button>
            </div>
        </div>
        <p class="task-title">${escapeHTML(task.title)}</p>
        <div class="task-bottom">
            <button class="move-btn" data-act="left" title="Önceki kolona taşı" aria-label="Önceki kolona taşı" ${idx === 0 ? "disabled" : ""}>${useIcon("i-left")}</button>
            ${task.id === ui.activeTaskId ? `<span class="focus-flag">${useIcon("i-target")}Odakta</span>` : "<span></span>"}
            <button class="move-btn" data-act="right" title="Sonraki kolona taşı" aria-label="Sonraki kolona taşı" ${idx === STATUSES.length - 1 ? "disabled" : ""}>${useIcon("i-right")}</button>
        </div>
    `;

    card.addEventListener("dragstart", (e) => {
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", task.id);
    });
    card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        $$(".task-list").forEach(l => l.classList.remove("drag-over"));
        // Bırakma iptal edildiyse DOM'u duruma geri döndür
        renderBoard();
    });

    card.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-act]");
        if (!btn) return;
        handleCardAction(task, btn.dataset.act, card);
    });

    $(".task-title", card).addEventListener("dblclick", () => startEditing(task, card));

    card.addEventListener("keydown", (e) => {
        if (e.target !== card) return;
        if (e.key === "Enter") startEditing(task, card);
        if (e.key === "Delete" || e.key === "Backspace") deleteTask(task);
        if (e.key === "ArrowRight" && e.altKey) handleCardAction(task, "right");
        if (e.key === "ArrowLeft" && e.altKey) handleCardAction(task, "left");
    });

    return card;
}

function handleCardAction(task, act, card) {
    if (act === "delete") return deleteTask(task);
    if (act === "edit") return startEditing(task, card);
    if (act === "focus") {
        setActiveTask(task.id);
        if (ui.activeTaskId) heroEl.scrollIntoView({ behavior: "smooth" });
        return;
    }
    if (act === "left" || act === "right") {
        const idx = STATUSES.indexOf(task.status) + (act === "right" ? 1 : -1);
        if (idx < 0 || idx >= STATUSES.length) return;
        setTaskStatus(task, STATUSES[idx]);
        saveTasks();
        renderBoard();
        // Klavye odağını taşınan kartta tut
        $(`.task-card[data-id="${CSS.escape(task.id)}"]`)?.focus();
    }
}

function startEditing(task, card) {
    const titleEl = $(".task-title", card);
    if (!titleEl || card.classList.contains("editing")) return;
    card.classList.add("editing");
    card.draggable = false;

    const input = document.createElement("textarea");
    input.className = "edit-input";
    input.value = task.title;
    input.maxLength = 200;
    input.rows = 2;
    titleEl.replaceWith(input);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    let done = false;
    const finish = (save) => {
        if (done) return;
        done = true;
        const value = input.value.trim();
        if (save && value && value !== task.title) {
            task.title = value;
            saveTasks();
        }
        renderBoard();
        renderActiveTask();
    };

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); }
        if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    input.addEventListener("blur", () => finish(true));
}

function deleteTask(task) {
    const index = tasks.indexOf(task);
    if (index === -1) return;
    tasks.splice(index, 1);
    const wasActive = ui.activeTaskId === task.id;
    saveTasks();
    renderBoard();
    renderActiveTask();

    toast(`“${task.title.length > 32 ? task.title.slice(0, 32) + "…" : task.title}” silindi`, {
        action: "Geri al",
        duration: 6000,
        onAction: () => {
            tasks.splice(Math.min(index, tasks.length), 0, task);
            if (wasActive) ui.activeTaskId = task.id;
            saveTasks();
            saveUI();
            renderBoard();
            renderActiveTask();
        }
    });
}

function renderBoard() {
    const filtering = searchInput.value.trim() !== "" || ui.filter !== "all";

    STATUSES.forEach(status => {
        const listEl = document.getElementById(status);
        const countEl = document.getElementById(`count-${status}`);
        const all = tasks.filter(t => t.status === status);
        const visible = all.filter(matchesFilters);

        countEl.textContent = filtering ? `${visible.length}/${all.length}` : all.length;
        listEl.innerHTML = "";
        listEl.classList.toggle("is-empty", visible.length === 0);
        listEl.dataset.emptyText = filtering && all.length ? "Eşleşen görev yok" : listEl.dataset.empty;
        visible.forEach(task => listEl.appendChild(createCard(task)));
    });
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = taskTitleInput.value.trim();
    if (!title) return;
    const priority = $('input[name="priority"]:checked', taskForm)?.value || "medium";

    tasks.push(normalizeTask({ id: uid(), title, priority, status: "todo", createdAt: Date.now() }));
    saveTasks();

    // Yeni görev filtrelerden dolayı gizlenmesin
    if (ui.filter !== "all" && ui.filter !== priority) setFilter("all");
    searchInput.value = "";
    renderBoard();
    taskTitleInput.value = "";
    taskTitleInput.focus();
});

searchInput.addEventListener("input", renderBoard);

function setFilter(filter) {
    ui.filter = filter;
    saveUI();
    $$("#filter-chips .chip").forEach(c => c.classList.toggle("active", c.dataset.filter === filter));
    renderBoard();
}

$$("#filter-chips .chip").forEach(chip => chip.addEventListener("click", () => setFilter(chip.dataset.filter)));

// ---------- SÜRÜKLE & BIRAK (kolon içinde sıralama dahil) ----------
function getDragAfterElement(list, y) {
    const cards = $$(".task-card:not(.dragging)", list);
    let closest = { offset: Number.NEGATIVE_INFINITY, element: null };
    cards.forEach(card => {
        const box = card.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) closest = { offset, element: card };
    });
    return closest.element;
}

$$(".task-list").forEach(list => {
    list.addEventListener("dragover", (e) => {
        const dragging = $(".task-card.dragging");
        if (!dragging) return;
        e.preventDefault();
        list.classList.add("drag-over");
        const after = getDragAfterElement(list, e.clientY);
        if (after) list.insertBefore(dragging, after);
        else list.appendChild(dragging);
    });

    list.addEventListener("dragleave", (e) => {
        if (!list.contains(e.relatedTarget)) list.classList.remove("drag-over");
    });

    list.addEventListener("drop", (e) => {
        e.preventDefault();
        list.classList.remove("drag-over");
        const dragging = $(".task-card.dragging");
        if (!dragging) return;

        const task = tasks.find(t => t.id === dragging.dataset.id);
        if (!task) return;
        setTaskStatus(task, list.id);

        // DOM'daki yeni sırayı görev dizisine yansıt
        const nextCard = dragging.nextElementSibling;
        tasks.splice(tasks.indexOf(task), 1);
        const nextTask = nextCard ? tasks.find(t => t.id === nextCard.dataset.id) : null;
        if (nextTask) {
            tasks.splice(tasks.indexOf(nextTask), 0, task);
        } else {
            // Kolonun sonuna: aynı durumdaki son görevin arkasına ekle
            let lastIdx = -1;
            tasks.forEach((t, i) => { if (t.status === task.status) lastIdx = i; });
            tasks.splice(lastIdx + 1, 0, task);
        }

        saveTasks();
        renderBoard();
    });
});

// ---------- İSTATİSTİKLER ----------
const DAY_NAMES = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const weekChart = $("#week-chart");
const weekTable = $("#week-table");
const chartTooltip = $("#chart-tooltip");

function calcStreak() {
    let streak = 0;
    const d = new Date();
    // Bugün henüz pomodoro yoksa seri dünden itibaren sayılır
    if (!(stats[dateKey(d)]?.pomodoros > 0)) d.setDate(d.getDate() - 1);
    while (stats[dateKey(d)]?.pomodoros > 0) {
        streak++;
        d.setDate(d.getDate() - 1);
    }
    return streak;
}

function niceMax(value) {
    if (value <= 30) return 30;
    const steps = [60, 90, 120, 180, 240, 300, 360, 480, 600, 720];
    return steps.find(s => s >= value) || Math.ceil(value / 120) * 120;
}

function renderStats() {
    const day = stats[dateKey()] || { focusMinutes: 0, pomodoros: 0, tasksDone: 0 };
    $("#stats-date").textContent = new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
    $("#stat-focus").textContent = formatMinutes(day.focusMinutes);
    $("#stat-pomos").innerHTML = `${day.pomodoros}<small> / ${settings.dailyGoal}</small>`;
    $("#stat-done").textContent = day.tasksDone;
    $("#stat-streak").textContent = `${calcStreak()} gün`;

    // Son 7 gün
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const s = stats[dateKey(d)] || { focusMinutes: 0, pomodoros: 0 };
        days.push({
            name: i === 0 ? "Bugün" : DAY_NAMES[d.getDay()],
            full: d.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "short" }),
            minutes: s.focusMinutes,
            pomodoros: s.pomodoros,
            today: i === 0
        });
    }
    const total = days.reduce((sum, d) => sum + d.minutes, 0);
    const max = niceMax(Math.max(...days.map(d => d.minutes)));
    $("#chart-total").textContent = `Toplam ${formatMinutes(total)}`;

    weekChart.innerHTML = `
        <div class="chart-grid">
            <span style="bottom:100%"><em>${max}</em></span>
            <span style="bottom:50%"><em>${max / 2}</em></span>
            <span style="bottom:0"><em>0</em></span>
        </div>
        <div class="chart-bars">
            ${days.map((d, i) => `
                <div class="bar-col${d.today ? " today" : ""}" data-i="${i}" tabindex="0"
                     aria-label="${d.full}: ${d.minutes} dakika, ${d.pomodoros} pomodoro">
                    <div class="bar-track">
                        ${d.minutes > 0 && d.today ? `<span class="bar-value" style="bottom:${(d.minutes / max) * 100}%">${d.minutes}</span>` : ""}
                        <div class="bar" style="height:${(d.minutes / max) * 100}%"></div>
                    </div>
                    <span class="bar-label">${d.name}</span>
                </div>`).join("")}
        </div>`;
    weekChart.setAttribute("aria-label", `Son 7 günün odak süresi, toplam ${total} dakika`);

    weekTable.innerHTML = `<caption>Son 7 günün odak süresi</caption>
        <tr><th>Gün</th><th>Dakika</th><th>Pomodoro</th></tr>
        ${days.map(d => `<tr><td>${d.full}</td><td>${d.minutes}</td><td>${d.pomodoros}</td></tr>`).join("")}`;

    $$(".bar-col", weekChart).forEach(col => {
        const d = days[+col.dataset.i];
        const show = () => {
            chartTooltip.innerHTML = `<strong>${d.full}</strong><span>${formatMinutes(d.minutes)} · ${d.pomodoros} pomodoro</span>`;
            chartTooltip.hidden = false;
            const card = weekChart.closest(".chart-card").getBoundingClientRect();
            const box = col.getBoundingClientRect();
            const left = box.left - card.left + box.width / 2;
            chartTooltip.style.left = `${Math.max(70, Math.min(card.width - 70, left))}px`;
        };
        const hide = () => { chartTooltip.hidden = true; };
        col.addEventListener("mouseenter", show);
        col.addEventListener("focus", show);
        col.addEventListener("mouseleave", hide);
        col.addEventListener("blur", hide);
    });
}

// ---------- AYARLAR ----------
const settingsDialog = $("#settings-dialog");
const settingsForm = $("#settings-form");
const fields = {
    focus: $("#set-focus"),
    short: $("#set-short"),
    long: $("#set-long"),
    interval: $("#set-interval"),
    autoBreak: $("#set-auto-break"),
    autoFocus: $("#set-auto-focus"),
    sound: $("#set-sound"),
    notify: $("#set-notify"),
    autoMove: $("#set-auto-move"),
    goal: $("#set-goal")
};

function openSettings() {
    fields.focus.value = settings.focusMinutes;
    fields.short.value = settings.shortBreakMinutes;
    fields.long.value = settings.longBreakMinutes;
    fields.interval.value = settings.longBreakInterval;
    fields.autoBreak.checked = settings.autoStartBreaks;
    fields.autoFocus.checked = settings.autoStartFocus;
    fields.sound.checked = settings.sound;
    fields.notify.checked = settings.notifications && "Notification" in window && Notification.permission === "granted";
    fields.autoMove.checked = settings.autoMoveTask;
    fields.goal.value = settings.dailyGoal;
    settingsDialog.showModal();
}

fields.notify.addEventListener("change", async () => {
    if (!fields.notify.checked) return;
    if (!("Notification" in window)) {
        fields.notify.checked = false;
        toast("Bu tarayıcı masaüstü bildirimlerini desteklemiyor.");
        return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
        fields.notify.checked = false;
        toast("Bildirim izni verilmedi.");
    }
});

$$("[data-preset]").forEach(btn => btn.addEventListener("click", () => {
    const [f, s, l] = btn.dataset.preset.split(",");
    fields.focus.value = f;
    fields.short.value = s;
    fields.long.value = l;
}));

settingsForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "save") return;
    const before = { f: settings.focusMinutes, s: settings.shortBreakMinutes, l: settings.longBreakMinutes };

    settings.focusMinutes = clamp(fields.focus.value, 1, 180, 25);
    settings.shortBreakMinutes = clamp(fields.short.value, 1, 60, 5);
    settings.longBreakMinutes = clamp(fields.long.value, 1, 90, 15);
    settings.longBreakInterval = clamp(fields.interval.value, 2, 12, 4);
    settings.autoStartBreaks = fields.autoBreak.checked;
    settings.autoStartFocus = fields.autoFocus.checked;
    settings.sound = fields.sound.checked;
    settings.notifications = fields.notify.checked;
    settings.autoMoveTask = fields.autoMove.checked;
    settings.dailyGoal = clamp(fields.goal.value, 1, 30, 8);
    saveSettings();

    const durationsChanged = before.f !== settings.focusMinutes || before.s !== settings.shortBreakMinutes || before.l !== settings.longBreakMinutes;
    if (durationsChanged) {
        if (timer.running) {
            toast("Yeni süreler bir sonraki oturumda geçerli olacak.");
        } else {
            resetTimer();
        }
    }
    renderTimerChrome();
    renderStats();
    toast("Ayarlar kaydedildi.");
});

$("#btn-settings").addEventListener("click", openSettings);

// ---------- KISAYOLLAR PENCERESİ ----------
const shortcutsDialog = $("#shortcuts-dialog");
const openShortcuts = () => shortcutsDialog.showModal();
$("#btn-shortcuts").addEventListener("click", openShortcuts);
$("#footer-shortcuts").addEventListener("click", openShortcuts);

// ---------- GERİ BİLDİRİM ----------
const feedbackDialog = $("#feedback-dialog");
const feedbackForm = $("#feedback-form");
const fbMessage = $("#fb-message");
const fbEmail = $("#fb-email");
const fbCount = $("#fb-count");
const fbError = $("#fb-error");
const fbSubmit = $("#fb-submit");
const fbCancel = $("#feedback-foot [data-close]");
const FB_MIN_MS = 3000; // sunucudaki bot eşiğiyle aynı
let fbOpenedAt = 0;

const FB_ERRORS = {
    invalid_message: "Mesaj 10 ile 2000 karakter arasında olmalı.",
    invalid_email: "E-posta adresi geçerli görünmüyor.",
    rate_limited: "Kısa sürede çok fazla mesaj gönderdin. Lütfen biraz sonra tekrar dene.",
    forbidden_origin: "Geri bildirim yalnızca focus.endersoft.com.tr üzerinden gönderilebilir.",
    default: "Mesaj şu an gönderilemedi. Biraz sonra tekrar dene ya da GitHub üzerinden bildir."
};

function setFeedbackView(done) {
    $("#feedback-body").hidden = done;
    $("#feedback-done").hidden = !done;
    fbSubmit.hidden = done;
    fbCancel.textContent = done ? "Kapat" : "Vazgeç";
}

function openFeedback() {
    setFeedbackView(false);
    fbError.textContent = "";
    fbOpenedAt = Date.now();
    feedbackDialog.showModal();
    fbMessage.focus();
}

fbMessage.addEventListener("input", () => {
    fbCount.textContent = `${fbMessage.value.length} / 2000`;
    if (fbError.textContent && fbMessage.value.trim().length >= 10) fbError.textContent = "";
});

feedbackForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = fbMessage.value.trim();
    const email = fbEmail.value.trim();

    if (message.length < 10) {
        fbError.textContent = "Lütfen en az 10 karakterlik bir mesaj yaz.";
        fbMessage.focus();
        return;
    }
    if (email && !fbEmail.checkValidity()) {
        fbError.textContent = FB_ERRORS.invalid_email;
        fbEmail.focus();
        return;
    }

    fbError.textContent = "";
    fbSubmit.disabled = true;
    fbSubmit.textContent = "Gönderiliyor…";

    try {
        // Çok hızlı yazan bir insan bot sanılmasın: eşiğe kadar bekle
        const wait = FB_MIN_MS - (Date.now() - fbOpenedAt);
        if (wait > 0) await new Promise(r => setTimeout(r, wait));

        const res = await fetch("/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                type: $('input[name="fb-type"]:checked', feedbackForm)?.value || "diger",
                message,
                email,
                website: $("#fb-website").value,
                elapsed: Date.now() - fbOpenedAt
            })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.ok) {
            feedbackForm.reset();
            fbCount.textContent = "0 / 2000";
            setFeedbackView(true);
        } else {
            fbError.textContent = FB_ERRORS[data.error] || FB_ERRORS.default;
        }
    } catch {
        fbError.textContent = "Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.";
    } finally {
        fbSubmit.disabled = false;
        fbSubmit.textContent = "Gönder";
    }
});

$("#btn-feedback").addEventListener("click", openFeedback);
$("#footer-feedback").addEventListener("click", openFeedback);

// Ortak dialog davranışı: kapat düğmeleri ve dışarı tıklayınca kapanma
$$("dialog").forEach(dialog => {
    $$("[data-close]", dialog).forEach(btn => btn.addEventListener("click", () => dialog.close()));
    dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
    });
});

// ---------- PANO MENÜSÜ (dışa/içe aktar, temizle) ----------
const btnMenu = $("#btn-menu");
const dropdown = $("#board-dropdown");
const importFile = $("#import-file");

function exportData() {
    return { app: "EndFocus", version: 2, exportedAt: new Date().toISOString(), tasks, settings, stats };
}

function closeMenu() {
    dropdown.hidden = true;
    btnMenu.setAttribute("aria-expanded", "false");
}

btnMenu.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.hidden = !dropdown.hidden;
    btnMenu.setAttribute("aria-expanded", String(!dropdown.hidden));
});
document.addEventListener("click", (e) => {
    if (!dropdown.hidden && !dropdown.contains(e.target)) closeMenu();
});

dropdown.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    closeMenu();

    if (action === "export") {
        const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `endfocus-${dateKey()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast("Veriler dışa aktarıldı.");
    }

    if (action === "import") importFile.click();

    if (action === "clear-done") {
        const removed = tasks.filter(t => t.status === "done");
        if (!removed.length) return toast("Temizlenecek tamamlanmış görev yok.");
        const snapshot = [...tasks];
        tasks = tasks.filter(t => t.status !== "done");
        saveTasks();
        renderBoard();
        toast(`${removed.length} tamamlanmış görev temizlendi`, {
            action: "Geri al",
            duration: 6000,
            onAction: () => { tasks = snapshot; saveTasks(); renderBoard(); }
        });
    }

    if (action === "copy") {
        const json = JSON.stringify(exportData(), null, 2);
        navigator.clipboard?.writeText(json)
            .then(() => toast("Veriler panoya kopyalandı."))
            .catch(() => toast("Panoya kopyalanamadı."));
    }

    if (action === "reset-stats") {
        // confirm() bazı ortamlarda engellendiği için onay sayfa içinde alınır
        toast("Tüm odak istatistikleri silinsin mi?", {
            action: "Evet, sıfırla",
            duration: 7000,
            onAction: () => {
                stats = {};
                saveStats();
                renderStats();
                toast("İstatistikler sıfırlandı.");
            }
        });
    }
});

importFile.addEventListener("change", async () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file) return;
    try {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data.tasks)) throw new Error("Geçersiz dosya");
        tasks = data.tasks.filter(t => t && t.title).map(normalizeTask);
        if (data.settings && typeof data.settings === "object") settings = { ...DEFAULT_SETTINGS, ...data.settings };
        if (data.stats && typeof data.stats === "object") stats = data.stats;
        saveTasks();
        saveSettings();
        saveStats();
        applyTheme();
        resetTimer();
        renderAll();
        toast(`${tasks.length} görev içe aktarıldı.`);
    } catch {
        toast("Dosya okunamadı. Geçerli bir EndFocus JSON dosyası seç.");
    }
});

// ---------- KLAVYE KISAYOLLARI ----------
document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTyping(document.activeElement)) {
        if (e.key === "Escape") document.activeElement.blur();
        return;
    }
    if ($("dialog[open]")) return;

    const key = e.key.toLowerCase();
    const actions = {
        " ": toggleTimer,
        "r": resetTimer,
        "s": () => completeSession({ skipped: true }),
        "f": toggleFullscreen,
        "t": toggleTheme,
        "1": () => setMode("focus"),
        "2": () => setMode("short"),
        "3": () => setMode("long"),
        "?": openShortcuts,
        "n": () => { $("#kanban-section").scrollIntoView({ behavior: "smooth" }); taskTitleInput.focus({ preventScroll: true }); },
        "/": () => { $("#kanban-section").scrollIntoView({ behavior: "smooth" }); searchInput.focus({ preventScroll: true }); }
    };

    // Odaklanmış bir düğme varken Boşluk o düğmeye ait olsun
    if (key === " " && document.activeElement?.tagName === "BUTTON") return;

    const fn = actions[key];
    if (fn) {
        e.preventDefault();
        fn();
    }
});

// ---------- BAŞLANGIÇ ----------
function renderAll() {
    $$("#filter-chips .chip").forEach(c => c.classList.toggle("active", c.dataset.filter === ui.filter));
    renderBoard();
    renderActiveTask();
    renderStats();
    renderTimerChrome();
}

applyTheme();

// Kapalıyken biten bir oturum varsa sessizce tamamla
if (timer.running && timer.endTime <= Date.now()) {
    completeSession({ silent: true });
    toast("Sen yokken bir oturum tamamlandı.");
} else if (timer.running) {
    startTicking();
}

renderAll();

// Geliştirici konsolunda imza
console.log(
    "%cEndFocus%c by EnderSoft · AGPL-3.0 · https://github.com/mrasidbudak/EndFocus",
    "color:#f3572e;font-weight:800;font-size:14px",
    "color:inherit;font-size:12px"
);

requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("preload")));

// Gece yarısı geçtiğinde "Bugün" istatistiklerini yenile
let lastDay = dateKey();
setInterval(() => {
    if (dateKey() !== lastDay) {
        lastDay = dateKey();
        renderStats();
    }
}, 60 * 1000);
