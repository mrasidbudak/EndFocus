// --- STATE & STORAGE ---
const STORAGE_KEY = "endfocus_tasks_v1";
const SETTINGS_KEY = "endfocus_timer_settings_v1";

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [
    { id: "t-1", title: "Java OOP mimarisini tamamla", priority: "low", status: "done" },
    { id: "t-2", title: "C++ Smart Pointers testlerini yaz", priority: "medium", status: "done" },
    { id: "t-3", title: "Kanban & Pomodoro uygulamasını GitHub'a yükle", priority: "high", status: "in-progress" },
    { id: "t-4", title: "Yeni staj başvurularını gözden geçir", priority: "medium", status: "todo" }
];

let timerSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {
    focusMinutes: 25,
    breakMinutes: 5
};

function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(timerSettings));
}

// --- POMODORO TIMER & CUSTOM DURATION ---
let isFocusMode = true;
let timeLeft = timerSettings.focusMinutes * 60;
let timerInterval = null;

const timerDisplay = document.getElementById("timer-display");
const pillFocus = document.getElementById("pill-focus");
const pillBreak = document.getElementById("pill-break");
const inputFocusMin = document.getElementById("input-focus-min");
const inputBreakMin = document.getElementById("input-break-min");
const btnApplyTime = document.getElementById("btn-apply-time");
const btnStart = document.getElementById("btn-start");
const btnPause = document.getElementById("btn-pause");
const btnReset = document.getElementById("btn-reset");
const btnFullscreen = document.getElementById("btn-fullscreen");
const pomodoroSection = document.getElementById("pomodoro-section");

// Inputları kayıtlı ayarlarla doldur
inputFocusMin.value = timerSettings.focusMinutes;
inputBreakMin.value = timerSettings.breakMinutes;

function updateTimerUI() {
    const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
    const secs = String(timeLeft % 60).padStart(2, "0");
    timerDisplay.textContent = `${mins}:${secs}`;
    document.title = `${mins}:${secs} — EndFocus`;
}

function startTimer() {
    if (timerInterval) return;
    timerInterval = setInterval(() => {
        if (timeLeft > 0) {
            timeLeft--;
            updateTimerUI();
        } else {
            pauseTimer();
            alert(isFocusMode ? "Odak süresi tamamlandı! Mola zamanı." : "Mola bitti! Yeni odak turuna geçebilirsin.");
            setMode(!isFocusMode);
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
}

function resetTimer() {
    pauseTimer();
    timeLeft = (isFocusMode ? timerSettings.focusMinutes : timerSettings.breakMinutes) * 60;
    updateTimerUI();
}

function setMode(focus) {
    pauseTimer();
    isFocusMode = focus;
    pillFocus.classList.toggle("active", isFocusMode);
    pillBreak.classList.toggle("active", !isFocusMode);
    timeLeft = (isFocusMode ? timerSettings.focusMinutes : timerSettings.breakMinutes) * 60;
    updateTimerUI();
}

btnApplyTime.addEventListener("click", () => {
    const newFocus = Math.max(1, Math.min(180, parseInt(inputFocusMin.value, 10) || 25));
    const newBreak = Math.max(1, Math.min(60, parseInt(inputBreakMin.value, 10) || 5));

    inputFocusMin.value = newFocus;
    inputBreakMin.value = newBreak;

    timerSettings.focusMinutes = newFocus;
    timerSettings.breakMinutes = newBreak;
    saveSettings();
    resetTimer();
});

pillFocus.addEventListener("click", () => setMode(true));
pillBreak.addEventListener("click", () => setMode(false));
btnStart.addEventListener("click", startTimer);
btnPause.addEventListener("click", pauseTimer);
btnReset.addEventListener("click", resetTimer);

// Gerçek Tam Ekran (Fullscreen API)
btnFullscreen.addEventListener("click", () => {
    if (!document.fullscreenElement) {
        pomodoroSection.requestFullscreen().catch(() => {});
        btnFullscreen.textContent = "✕ Tam Ekrandan Çık";
    } else {
        document.exitFullscreen();
        btnFullscreen.textContent = "⛶ Tam Ekran";
    }
});

document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) {
        btnFullscreen.textContent = "⛶ Tam Ekran";
    }
});

// --- KANBAN RENDER & CRUD ---
const taskForm = document.getElementById("task-form");
const taskTitleInput = document.getElementById("task-title");
const taskPrioritySelect = document.getElementById("task-priority");

const priorityLabels = {
    high: "Yüksek",
    medium: "Orta",
    low: "Düşük"
};

function renderBoard() {
    const columns = ["todo", "in-progress", "done"];

    columns.forEach(status => {
        const listEl = document.getElementById(status);
        const countEl = document.getElementById(`count-${status}`);
        const filtered = tasks.filter(t => t.status === status);

        countEl.textContent = filtered.length;
        listEl.innerHTML = "";

        filtered.forEach(task => {
            const card = document.createElement("div");
            card.className = "task-card";
            card.draggable = true;
            card.dataset.id = task.id;

            card.innerHTML = `
                <div class="task-top">
                    <span class="priority-tag priority-${task.priority}">${priorityLabels[task.priority]}</span>
                    <button class="delete-btn" title="Görevi Sil" data-id="${task.id}">&times;</button>
                </div>
                <p class="task-title">${escapeHTML(task.title)}</p>
            `;

            card.addEventListener("dragstart", () => card.classList.add("dragging"));
            card.addEventListener("dragend", () => card.classList.remove("dragging"));

            card.querySelector(".delete-btn").addEventListener("click", () => {
                tasks = tasks.filter(t => t.id !== task.id);
                saveTasks();
                renderBoard();
            });

            listEl.appendChild(card);
        });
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

    tasks.push({
        id: `t-${Date.now()}`,
        title,
        priority: taskPrioritySelect.value,
        status: "todo"
    });

    saveTasks();
    renderBoard();
    taskTitleInput.value = "";
});

// --- HTML5 DRAG & DROP ZONE LOGIC ---
document.querySelectorAll(".task-list").forEach(list => {
    list.addEventListener("dragover", (e) => {
        e.preventDefault();
        list.classList.add("drag-over");
    });

    list.addEventListener("dragleave", () => {
        list.classList.remove("drag-over");
    });

    list.addEventListener("drop", (e) => {
        e.preventDefault();
        list.classList.remove("drag-over");

        const draggingCard = document.querySelector(".dragging");
        if (!draggingCard) return;

        const taskId = draggingCard.dataset.id;
        const newStatus = list.id;

        const task = tasks.find(t => t.id === taskId);
        if (task && task.status !== newStatus) {
            task.status = newStatus;
            saveTasks();
            renderBoard();
        }
    });
});

// Initial Render
renderBoard();
updateTimerUI();
