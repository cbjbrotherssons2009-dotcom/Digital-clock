// ===== Clock and Shared State =====
function showTime() {
  const time = new Date();
  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");
  if (clockEl) clockEl.innerHTML = time.toLocaleTimeString();
  if (dateEl) dateEl.innerHTML = time.toLocaleDateString();
}

showTime();
setInterval(showTime, 1000);

const THEME_KEY = "digitalClockTheme";
const themeBtn = document.getElementById("themeBtn");
const savedTheme = localStorage.getItem(THEME_KEY);

if (savedTheme === "light") document.body.classList.add("light-mode");
if (themeBtn) {
  themeBtn.textContent = document.body.classList.contains("light-mode") ? "dark mode" : "light mode";
  themeBtn.addEventListener("click", function () {
    document.body.classList.toggle("light-mode");
    const isLight = document.body.classList.contains("light-mode");
    themeBtn.textContent = isLight ? "dark mode" : "light mode";
    localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
  });
}

// ===== Navigation =====
function showTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach((el) => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((el) => el.classList.remove("active"));
  const targetTab = document.getElementById(tabId);
  if (targetTab) targetTab.classList.add("active");
  if (btn) btn.classList.add("active");
}

document.querySelectorAll(".nav-btn[data-tab]").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab, button));
});

// ===== Stopwatch =====
let swSeconds = 0;
let swInterval = null;

function renderStopwatch() {
  const hrs = String(Math.floor(swSeconds / 3600)).padStart(2, "0");
  const mins = String(Math.floor((swSeconds % 3600) / 60)).padStart(2, "0");
  const secs = String(swSeconds % 60).padStart(2, "0");
  const swEl = document.getElementById("stopwatch");
  if (swEl) swEl.textContent = `${hrs}:${mins}:${secs}`;
}

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");

if (startBtn) {
  startBtn.onclick = () => {
    if (swInterval) return;
    swInterval = setInterval(() => {
      swSeconds++;
      renderStopwatch();
    }, 1000);
  };
}

if (pauseBtn) {
  pauseBtn.onclick = () => {
    clearInterval(swInterval);
    swInterval = null;
  };
}

if (resetBtn) {
  resetBtn.onclick = () => {
    clearInterval(swInterval);
    swInterval = null;
    swSeconds = 0;
    renderStopwatch();
  };
}

renderStopwatch();

// ===== Shared Loop Wheel Helper (Timer + Alarm) =====
function createLoopWheel(el, values, formatFn, itemHeight, initialValue, onSelect) {
  if (!el) return { setValue: () => {}, getValue: () => initialValue };

  const count = values.length;
  const repeat = 3;
  const total = count * repeat;
  let currentValue = initialValue;
  let isRecentering = false;

  el.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const val = values[i % count];
    const div = document.createElement("div");
    div.className = "timer-wheel-item";
    div.textContent = formatFn(val);
    div.dataset.value = String(val);
    div.addEventListener("click", () => {
      el.scrollTo({ top: i * itemHeight, behavior: "smooth" });
    });
    el.appendChild(div);
  }

  function highlightIndex(idx) {
    Array.from(el.children).forEach((child, i) => {
      child.classList.toggle("selected", i === idx);
    });
  }

  function jumpToMiddle(targetVal, smooth = false) {
    const valIdx = Math.max(0, values.indexOf(targetVal));
    const targetScroll = (count + valIdx) * itemHeight;
    currentValue = values[valIdx];

    if (smooth) {
      el.scrollTo({ top: targetScroll, behavior: "smooth" });
    } else {
      const prevSnap = el.style.scrollSnapType;
      el.style.scrollSnapType = "none";
      el.scrollTop = targetScroll;
      requestAnimationFrame(() => {
        el.style.scrollSnapType = prevSnap || "y mandatory";
      });
    }
    highlightIndex(count + valIdx);
    onSelect(currentValue);
  }

  function syncOnScroll(allowRecenter) {
    if (isRecentering) return;
    let idx = Math.round(el.scrollTop / itemHeight);
    idx = Math.max(0, Math.min(total - 1, idx));

    if (allowRecenter) {
      if (idx < count) {
        idx += count;
        isRecentering = true;
        const prevSnap = el.style.scrollSnapType;
        el.style.scrollSnapType = "none";
        el.scrollTop = idx * itemHeight;
        requestAnimationFrame(() => {
          el.style.scrollSnapType = prevSnap || "y mandatory";
          isRecentering = false;
        });
      } else if (idx >= count * 2) {
        idx -= count;
        isRecentering = true;
        const prevSnap = el.style.scrollSnapType;
        el.style.scrollSnapType = "none";
        el.scrollTop = idx * itemHeight;
        requestAnimationFrame(() => {
          el.style.scrollSnapType = prevSnap || "y mandatory";
          isRecentering = false;
        });
      }
    }

    currentValue = values[idx % count];
    highlightIndex(idx);
    onSelect(currentValue);
  }

  jumpToMiddle(initialValue, false);

  let scrollTimer = null;
  el.addEventListener("scroll", () => {
    syncOnScroll(false);
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => syncOnScroll(true), 90);
  });

  return {
    setValue: (val, smooth = false) => jumpToMiddle(val, smooth),
    getValue: () => currentValue,
  };
}

// ===== Timer (with Loop Wheels) =====
// ===== Timer (Hour : Min : Sec Loop Wheels) =====
const PRESET_KEY = "digitalClockTimerMin";
let timerRemaining = 60;
let timerInterval = null;
let selectedTimerHour = 0;
let selectedTimerMin = 1;
let selectedTimerSec = 0;

function playTimerBeep() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.value = 0.15;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  setTimeout(() => {
    osc.stop();
    ctx.close();
  }, 450);
}

function renderTimer() {
  const hrs = String(Math.floor(timerRemaining / 3600)).padStart(2, "0");
  const mins = String(Math.floor((timerRemaining % 3600) / 60)).padStart(2, "0");
  const secs = String(timerRemaining % 60).padStart(2, "0");
  const display = document.getElementById("timerDisplay");
  if (display) display.textContent = `${hrs}:${mins}:${secs}`;
}

const timerHours = Array.from({ length: 24 }, (_, i) => i);
const timerMins = Array.from({ length: 60 }, (_, i) => i);
const timerSecs = Array.from({ length: 60 }, (_, i) => i);

const timerHourWheelCtrl = createLoopWheel(
  document.getElementById("timerHourWheel"),
  timerHours,
  (v) => String(v).padStart(2, "0"),
  60,
  0,
  (val) => {
    selectedTimerHour = val;
    if (!timerInterval) {
      timerRemaining = selectedTimerHour * 3600 + selectedTimerMin * 60 + selectedTimerSec;
      renderTimer();
    }
  }
);

const timerMinWheelCtrl = createLoopWheel(
  document.getElementById("timerMinWheel"),
  timerMins,
  (v) => String(v).padStart(2, "0"),
  60,
  1,
  (val) => {
    selectedTimerMin = val;
    if (!timerInterval) {
      timerRemaining = selectedTimerHour * 3600 + selectedTimerMin * 60 + selectedTimerSec;
      renderTimer();
    }
  }
);

const timerSecWheelCtrl = createLoopWheel(
  document.getElementById("timerSecWheel"),
  timerSecs,
  (v) => String(v).padStart(2, "0"),
  60,
  0,
  (val) => {
    selectedTimerSec = val;
    if (!timerInterval) {
      timerRemaining = selectedTimerHour * 3600 + selectedTimerMin * 60 + selectedTimerSec;
      renderTimer();
    }
  }
);

function syncTimerFromWheels() {
  timerRemaining = selectedTimerHour * 3600 + selectedTimerMin * 60 + selectedTimerSec;
  renderTimer();
}

const timerToggleBtn = document.getElementById("timerToggleBtn");
const timerResetBtn = document.getElementById("timerResetBtn");

function updateTimerToggleIcon() {
  if (!timerToggleBtn) return;
  timerToggleBtn.textContent = timerInterval ? "❚❚" : "▶";
  timerToggleBtn.setAttribute("aria-label", timerInterval ? "Pause timer" : "Start timer");
}

if (timerToggleBtn) {
  timerToggleBtn.onclick = () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      updateTimerToggleIcon();
      return;
    }

    if (timerRemaining <= 0) syncTimerFromWheels();
    if (timerRemaining <= 0) return;

    timerInterval = setInterval(() => {
      timerRemaining--;
      renderTimer();
      if (timerRemaining <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        updateTimerToggleIcon();
        playTimerBeep();
      }
    }, 1000);

    updateTimerToggleIcon();
  };
}

if (timerResetBtn) {
  timerResetBtn.onclick = () => {
    clearInterval(timerInterval);
    timerInterval = null;
    syncTimerFromWheels();
    updateTimerToggleIcon();
  };
}

updateTimerToggleIcon();

const CUSTOM_PRESETS_KEY = "digitalClockCustomPresets";
const DEFAULT_PRESETS = [
  { id: "focus", title: "Focus", minutes: 10 },
  { id: "pomodoro", title: "Pomodoro", minutes: 25 },
  { id: "deep", title: "Deep Work", minutes: 50 },
];

function loadTimerPresets() {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .map((item, i) => ({
          id: String(item.id || i),
          title: String(item.title || "Custom").slice(0, 32),
          minutes: Math.max(1, Math.min(720, Number(item.minutes) || 10)),
        }));
    }
  } catch (_) {}
  return DEFAULT_PRESETS.map((p) => ({ ...p }));
}

let timerPresets = loadTimerPresets();

function saveTimerPresets() {
  localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(timerPresets));
}

function formatPresetHMS(totalMinutes) {
  const safe = Math.max(0, Math.floor(Number(totalMinutes) || 0));
  const h = String(Math.floor(safe / 60)).padStart(2, "0");
  const m = String(safe % 60).padStart(2, "0");
  return `${h}:${m}:00`;
}

function applyPreset(minutes) {
  clearInterval(timerInterval);
  timerInterval = null;
  if (typeof updateTimerToggleIcon === "function") updateTimerToggleIcon();

  const safeMin = Math.max(0, Math.min(1439, Number(minutes) || 0));
  selectedTimerHour = Math.floor(safeMin / 60);
  selectedTimerMin = safeMin % 60;
  selectedTimerSec = 0;

  timerHourWheelCtrl.setValue(selectedTimerHour, true);
  timerMinWheelCtrl.setValue(selectedTimerMin, true);
  timerSecWheelCtrl.setValue(0, true);

  timerRemaining = safeMin * 60;
  renderTimer();
  localStorage.setItem(PRESET_KEY, String(safeMin));
}

function renderPresetCards() {
  const list = document.getElementById("timerPresetCards");
  if (!list) return;
  list.innerHTML = "";

  timerPresets.forEach((preset, index) => {
    const card = document.createElement("div");
    card.className = "timer-preset-card";

    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "timer-preset-main";

    const titleEl = document.createElement("span");
    titleEl.className = "timer-preset-title";
    titleEl.textContent = preset.title;

    const timeEl = document.createElement("span");
    timeEl.className = "timer-preset-time";
    timeEl.textContent = formatPresetHMS(preset.minutes);

    mainBtn.append(titleEl, timeEl);
    mainBtn.addEventListener("click", () => applyPreset(preset.minutes));

    const editBtn = document.createElement("button");
editBtn.type = "button";
editBtn.className = "timer-preset-edit";
editBtn.setAttribute("aria-label", `Edit ${preset.title}`);
editBtn.textContent = "✎";
editBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  openPresetModal(index);
});


    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "timer-preset-del";
    delBtn.setAttribute("aria-label", `Delete ${preset.title}`);
    delBtn.textContent = "×";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      timerPresets.splice(index, 1);
      if (timerPresets.length === 0) {
        timerPresets = DEFAULT_PRESETS.map((p) => ({ ...p }));
      }
      saveTimerPresets();
      renderPresetCards();
    });

    card.append(mainBtn, editBtn, delBtn);
    list.appendChild(card);
  });
}

const addPresetBtn = document.getElementById("addPresetBtn");
if (addPresetBtn) {
  addPresetBtn.addEventListener("click", () => {
    openPresetModal(null)
  });
}

renderPresetCards();

const savedPreset = Number(localStorage.getItem(PRESET_KEY));
if (savedPreset > 0) {
  applyPreset(savedPreset);
} else {
  renderTimer();
}

const presetModal = document.getElementById("presetModal");
const presetModalTitle = document.getElementById("presetModalTitle");
const presetNameInput = document.getElementById("presetNameInput");
const presetHoursWheel = document.getElementById("presetHoursWheel");
const presetMinsWheel = document.getElementById("presetMinsWheel");
const presetSecsWheel = document.getElementById("presetSecsWheel");
const presetCancelBtn = document.getElementById("presetCancelBtn");
const presetSaveBtn = document.getElementById("presetSaveBtn");

let editingPresetIndex = null;
const PRESET_WHEEL_H = 44;

function buildPresetWheel(el, max, selected) {
  if (!el) return;
  el.innerHTML = "";
  const topPad = document.createElement("div");
  topPad.style.height = `${PRESET_WHEEL_H}px`;
  el.appendChild(topPad);

  for (let i = 0; i <= max; i++) {
    const item = document.createElement("div");
    item.className = "preset-wheel-item";
    item.textContent = String(i).padStart(2, "0");
    el.appendChild(item);
  }

  const botPad = document.createElement("div");
  botPad.style.height = `${PRESET_WHEEL_H}px`;
  el.appendChild(botPad);

  el.scrollTop = Math.max(0, selected) * PRESET_WHEEL_H;
}

function readPresetWheel(el, max) {
  if (!el) return 0;
  const idx = Math.round(el.scrollTop / PRESET_WHEEL_H);
  return Math.min(max, Math.max(0, idx));
}

function openPresetModal(index = null) {
  editingPresetIndex = index;
  const isEdit = index !== null && timerPresets[index];
  const preset = isEdit ? timerPresets[index] : { title: "", minutes: 10 };
  const totalSec = Math.max(0, Math.round((Number(preset.minutes) || 0) * 60));

  presetModalTitle.textContent = isEdit ? "Edit preset" : "New preset";
  presetNameInput.value = isEdit ? preset.title : "";

  buildPresetWheel(presetHoursWheel, 23, Math.floor(totalSec / 3600));
  buildPresetWheel(presetMinsWheel, 59, Math.floor((totalSec % 3600) / 60));
  buildPresetWheel(presetSecsWheel, 59, totalSec % 60);

  presetModal.classList.add("open");
  presetModal.setAttribute("aria-hidden", "false");
}

function closePresetModal() {
  presetModal.classList.remove("open");
  presetModal.setAttribute("aria-hidden", "true");
  editingPresetIndex = null;
}

presetCancelBtn?.addEventListener("click", closePresetModal);

presetSaveBtn?.addEventListener("click", () => {
  const h = readPresetWheel(presetHoursWheel, 23);
  const m = readPresetWheel(presetMinsWheel, 59);
  const s = readPresetWheel(presetSecsWheel, 59);
  const totalMinutes = h * 60 + m + s / 60;
  if (totalMinutes <= 0) return;

  const title = (presetNameInput.value || "").trim().slice(0, 32) || "Custom";
  const roundedMins = Math.round(totalMinutes * 100) / 100;

  if (editingPresetIndex !== null && timerPresets[editingPresetIndex]) {
    timerPresets[editingPresetIndex] = {
      ...timerPresets[editingPresetIndex],
      title,
      minutes: roundedMins,
    };
  } else {
    timerPresets.push({ title, minutes: roundedMins });
  }

  saveTimerPresets();
  renderPresetCards();
  closePresetModal();
});


// ===== Menu Dropdown =====
const menuBtn = document.getElementById("menuBtn");
const menuDropdown = document.getElementById("menuDropdown");

if (menuBtn && menuDropdown) {
  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    menuDropdown.classList.toggle("open");
  });

  document.addEventListener("click", () => {
    menuDropdown.classList.remove("open");
  });
}

// ===== Stopwatch Laps =====
(() => {
  const lapBtn = document.getElementById("LapBtn");
  const lapList = document.getElementById("lapList");
  const stopwatchEl = document.getElementById("stopwatch");
  const resetLapBtn = document.getElementById("resetBtn");
  let lapCount = 0;

  if (!lapBtn || !lapList || !stopwatchEl) return;

  lapBtn.addEventListener("click", () => {
    const currentText = stopwatchEl.textContent.trim();
    if (!currentText || currentText === "00:00:00") return;

    lapCount += 1;
    const li = document.createElement("li");

    const label = document.createElement("span");
    label.textContent = `Lap ${lapCount}`;

    const value = document.createElement("span");
    value.textContent = currentText;

    li.append(label, value);
    lapList.prepend(li);
  });

  if (resetLapBtn) {
    resetLapBtn.addEventListener("click", () => {
      lapList.innerHTML = "";
      lapCount = 0;
    });
  }
})();

// ===== Alarm =====
(() => {
  const ALARM_KEY = "digitalClockAlarms";
  const alarmList = document.getElementById("alarmList");
  const alarmEmptyState = document.getElementById("alarmEmptyState");
  const alarmStatus = document.getElementById("alarmStatus");
  const openModalBtn = document.getElementById("openAlarmModalBtn");
  const alarmModal = document.getElementById("alarmModal");
  const alarmModalTitle = document.getElementById("alarmModalTitle");
  const cancelAlarmBtn = document.getElementById("cancelAlarmBtn");
  const addAlarmBtn = document.getElementById("addAlarmBtn");
  const alarmLabelInput = document.getElementById("alarmLabelInput");
  const naRingInText = document.getElementById("naRingInText");

  const hourWheel = document.getElementById("naHourWheel");
  const minWheel = document.getElementById("naMinWheel");
  const ampmWheel = document.getElementById("naAmPmWheel");
  const ringOnceBtn = document.getElementById("naRingOnceBtn");
  const customBtn = document.getElementById("naCustomBtn");
  const daysRow = document.getElementById("naDaysRow");
  const ringtoneInput = document.getElementById("naRingtoneInput");
  const ringtoneNameEl = document.getElementById("naRingtoneName");
  const vibrateToggle = document.getElementById("naVibrateToggle");
  const snoozeToggle = document.getElementById("naSnoozeToggle");

  if (!alarmList || !openModalBtn || !alarmModal || !hourWheel) return;

  const WEEK_DAYS = [
    { key: "Sun", full: "Sunday" },
    { key: "Mon", full: "Monday" },
    { key: "Tue", full: "Tuesday" },
    { key: "Wed", full: "Wednesday" },
    { key: "Thu", full: "Thursday" },
    { key: "Fri", full: "Friday" },
    { key: "Sat", full: "Saturday" },
  ];

  let alarms = JSON.parse(localStorage.getItem(ALARM_KEY) || "[]");
  let lastTriggeredKey = "";
  let repeatMode = "once";
  let selectedDays = [];
  let selectedRingtoneName = "Default Beep";
  let selectedRingtoneUrl = null;
  let customAudio = null;
  let editingIndex = null;

  const ITEM_H = 48;
  let selHour = 7;
  let selMin = 0;
  let selAmPm = "AM";

  function setBottomNavVisible(isVisible) {
    const bottomNav = document.querySelector(".bottom-nav");
    if (bottomNav) bottomNav.classList.toggle("modal-open", !isVisible);
  }

  function saveAlarms() {
    localStorage.setItem(ALARM_KEY, JSON.stringify(alarms));
  }

  function getSelected24Hour() {
    let h = selHour % 12;
    if (selAmPm === "PM") h += 12;
    return `${String(h).padStart(2, "0")}:${String(selMin).padStart(2, "0")}`;
  }

  function parse24HourTo12(time24) {
    const [hStr, mStr] = time24.split(":");
    let h = Number(hStr);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return { hour: h, minute: Number(mStr), ampm };
  }

  function format12Hour(time24) {
    const [hStr, mStr] = time24.split(":");
    let h = Number(hStr);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return { main: `${h}:${mStr}`, ampm };
  }

  function formatRepeatLabel(alarm) {
    if (alarm.repeat !== "custom" || !Array.isArray(alarm.days) || alarm.days.length === 0) {
      return "Ring once";
    }
    const uniqueDays = WEEK_DAYS
      .filter((d) => alarm.days.includes(d.key))
      .map((d) => d.full);
    if (uniqueDays.length === 7) return "Everyday";
    return uniqueDays.join(", ");
  }

  function setRepeatUI(mode, days = []) {
    repeatMode = mode;
    selectedDays = [...days];
    const isCustom = mode === "custom";
    ringOnceBtn.classList.toggle("active", !isCustom);
    customBtn.classList.toggle("active", isCustom);
    daysRow.classList.toggle("hidden", !isCustom);
    daysRow.querySelectorAll(".na-day").forEach((btn) => {
      btn.classList.toggle("active", selectedDays.includes(btn.dataset.day));
    });
  }

  function updateModalRingIn() {
    if (!naRingInText) return;
    const now = new Date();
    const [h, m] = getSelected24Hour().split(":").map(Number);
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    const totalMins = Math.ceil((target - now) / 60000);
    naRingInText.textContent = `Alarm will ring in ${Math.floor(totalMins / 60)} h ${totalMins % 60} min.`;
  }

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const mins = Array.from({ length: 60 }, (_, i) => i);
  const ampms = ["AM", "PM"];

  const hourWheelCtrl = createLoopWheel(
    hourWheel,
    hours,
    (v) => `${v} h`,
    ITEM_H,
    selHour,
    (v) => {
      selHour = v;
      updateModalRingIn();
    }
  );

  const minWheelCtrl = createLoopWheel(
    minWheel,
    mins,
    (v) => `${String(v).padStart(2, "0")} min`,
    ITEM_H,
    selMin,
    (v) => {
      selMin = v;
      updateModalRingIn();
    }
  );

  function buildStaticWheel(el, values, formatFn, onSelect) {
    if (!el) return { setValue: () => {} };
    el.innerHTML = "";
    values.forEach((val) => {
      const div = document.createElement("div");
      div.className = "na-wheel-item";
      div.textContent = formatFn(val);
      div.addEventListener("click", () => {
        const idx = values.indexOf(val);
        el.scrollTo({ top: idx * ITEM_H, behavior: "smooth" });
      });
      el.appendChild(div);
    });

    el.addEventListener("scroll", () => {
      const idx = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / ITEM_H)));
      Array.from(el.children).forEach((child, i) => child.classList.toggle("selected", i === idx));
      onSelect(values[idx]);
      updateModalRingIn();
    });

    return {
      setValue: (targetVal) => {
        const idx = Math.max(0, values.indexOf(targetVal));
        el.scrollTop = idx * ITEM_H;
        Array.from(el.children).forEach((child, i) => child.classList.toggle("selected", i === idx));
      },
    };
  }

  const ampmWheelCtrl = buildStaticWheel(ampmWheel, ampms, (v) => v, (v) => (selAmPm = v));

  function updateNextAlarmText() {
    if (!alarmStatus) return;
    const enabled = alarms.filter((a) => a.enabled);
    if (enabled.length === 0) {
      alarmStatus.textContent = "No active alarm";
      return;
    }
    const now = new Date();
    let minDiffMs = Infinity;
    enabled.forEach((a) => {
      const [h, m] = a.time.split(":").map(Number);
      const target = new Date(now);
      target.setHours(h, m, 0, 0);
      if (target <= now) target.setDate(target.getDate() + 1);
      const diff = target - now;
      if (diff < minDiffMs) minDiffMs = diff;
    });
    const totalMins = Math.ceil(minDiffMs / 60000);
    alarmStatus.textContent = `Alarm will ring in ${Math.floor(totalMins / 60)} h ${totalMins % 60} min.`;
  }

  function openModalForNew() {
    setBottomNavVisible(false);
    editingIndex = null;
    if (alarmModalTitle) alarmModalTitle.textContent = "New alarm";
    const now = new Date();
    const h = now.getHours();
    selAmPm = h >= 12 ? "PM" : "AM";
    selHour = h % 12 || 12;
    selMin = now.getMinutes();

    alarmLabelInput.value = "";
    setRepeatUI("once", []);
    selectedRingtoneName = "Default Beep";
    selectedRingtoneUrl = null;
    customAudio = null;
    ringtoneNameEl.textContent = "Default Beep";
    vibrateToggle.checked = true;
    snoozeToggle.checked = true;

    alarmModal.classList.remove("hidden");
    requestAnimationFrame(() => {
      hourWheelCtrl.setValue(selHour, false);
      minWheelCtrl.setValue(selMin, false);
      ampmWheelCtrl.setValue(selAmPm);
      updateModalRingIn();
    });
  }

  function openModalForEdit(index) {
    setBottomNavVisible(false);
    const alarm = alarms[index];
    if (!alarm) return;
    editingIndex = index;
    if (alarmModalTitle) alarmModalTitle.textContent = "Edit alarm";

    const parsed = parse24HourTo12(alarm.time);
    selHour = parsed.hour;
    selMin = parsed.minute;
    selAmPm = parsed.ampm;

    alarmLabelInput.value = alarm.label || "";
    setRepeatUI(alarm.repeat || "once", alarm.days || []);
    selectedRingtoneName = alarm.ringtone || "Default Beep";
    ringtoneNameEl.textContent = selectedRingtoneName;
    vibrateToggle.checked = alarm.vibrate !== false;
    snoozeToggle.checked = alarm.snooze !== false;

    alarmModal.classList.remove("hidden");
    requestAnimationFrame(() => {
      hourWheelCtrl.setValue(selHour, false);
      minWheelCtrl.setValue(selMin, false);
      ampmWheelCtrl.setValue(selAmPm);
      updateModalRingIn();
    });
  }

  function renderAlarms() {
    alarmList.innerHTML = "";
    const hasAlarms = alarms.length > 0;
    if (alarmEmptyState) alarmEmptyState.classList.toggle("hidden", hasAlarms);
    alarmList.classList.toggle("hidden", !hasAlarms);
    if (alarmStatus) alarmStatus.classList.toggle("hidden", !hasAlarms);

    alarms.forEach((alarm, index) => {
      const li = document.createElement("li");
      if (alarm.enabled) li.classList.add("is-active");

      const { main, ampm } = format12Hour(alarm.time);
      const repeatLabel = formatRepeatLabel(alarm);
      const subText = alarm.label ? `${alarm.label} • ${repeatLabel}` : repeatLabel;

      const info = document.createElement("div");
      info.className = "alarm-info";
      info.style.cursor = "pointer";
      info.innerHTML = `
        <div class="alarm-time-row">
          <span class="alarm-time-main">${main}</span>
          <span class="alarm-time-ampm">${ampm}</span>
        </div>
        <div class="alarm-sub">${subText}</div>
      `;
      info.addEventListener("click", () => openModalForEdit(index));

      const actions = document.createElement("div");
      actions.className = "alarm-actions";

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "alarm-del-btn";
      delBtn.textContent = "×";
      delBtn.addEventListener("click", () => {
        if (confirm("Delete this alarm?")) {
          alarms.splice(index, 1);
          saveAlarms();
          renderAlarms();
        }
      });

      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.className = "alarm-toggle";
      toggle.checked = alarm.enabled;
      toggle.addEventListener("change", () => {
        alarms[index].enabled = toggle.checked;
        saveAlarms();
        renderAlarms();
      });

      actions.append(delBtn, toggle);
      li.append(info, actions);
      alarmList.appendChild(li);
    });

    updateNextAlarmText();
  }

  ringOnceBtn.addEventListener("click", () => setRepeatUI("once", []));
  customBtn.addEventListener("click", () => setRepeatUI("custom", selectedDays));

  daysRow.querySelectorAll(".na-day").forEach((btn) => {
    btn.addEventListener("click", () => {
      const day = btn.dataset.day;
      btn.classList.toggle("active");
      selectedDays = selectedDays.includes(day)
        ? selectedDays.filter((d) => d !== day)
        : [...selectedDays, day];
    });
  });

  ringtoneInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    selectedRingtoneName = file.name;
    selectedRingtoneUrl = URL.createObjectURL(file);
    ringtoneNameEl.textContent = file.name;
    customAudio = new Audio(selectedRingtoneUrl);
  });

  openModalBtn.addEventListener("click", openModalForNew);

  cancelAlarmBtn.addEventListener("click", () => {
    editingIndex = null;
    alarmModal.classList.add("hidden");
    setBottomNavVisible(true);
  });

  addAlarmBtn.addEventListener("click", () => {
    const updatedAlarm = {
      time: getSelected24Hour(),
      label: alarmLabelInput.value.trim(),
      enabled: editingIndex !== null ? alarms[editingIndex].enabled : true,
      repeat: repeatMode,
      days: repeatMode === "custom" ? [...selectedDays] : [],
      ringtone: selectedRingtoneName,
      vibrate: vibrateToggle.checked,
      snooze: snoozeToggle.checked,
    };

    if (editingIndex !== null) {
      alarms[editingIndex] = updatedAlarm;
    } else {
      alarms.push(updatedAlarm);
    }

    editingIndex = null;
    alarmLabelInput.value = "";
    alarmModal.classList.add("hidden");
    setBottomNavVisible(true);
    saveAlarms();
    renderAlarms();
  });

  setInterval(() => {
    const now = new Date();
    const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const triggerKey = `${now.toDateString()}-${currentHHMM}`;

    if (lastTriggeredKey !== triggerKey) {
      const hit = alarms.find((a) => a.enabled && a.time === currentHHMM);
      if (hit) {
        lastTriggeredKey = triggerKey;
        if (customAudio && hit.ringtone !== "Default Beep") {
          customAudio.play().catch(() => {});
        } else if (typeof playTimerBeep === "function") {
          playTimerBeep();
          setTimeout(playTimerBeep, 600);
        }
        if (hit.vibrate && navigator.vibrate) navigator.vibrate([300, 150, 300]);
        alert(`Alarm: ${hit.label || `${format12Hour(currentHHMM).main} ${format12Hour(currentHHMM).ampm}`}`);
      }
    }
    updateNextAlarmText();
  }, 10000);

  renderAlarms();
})();