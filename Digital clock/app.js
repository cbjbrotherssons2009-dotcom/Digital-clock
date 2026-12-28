// ===== Clock and Shared State =====
function showTime() {
      let time = new Date();
      document.getElementById("clock").innerHTML = time.toLocaleTimeString();
      document.getElementById("date").innerHTML = time.toLocaleDateString();
    }

    showTime();
    const THEME_KEY = "digitalClockTheme";
    const themeBtn = document.getElementById("themeBtn");
    const savedTheme = localStorage.getItem(THEME_KEY);

    if (savedTheme === "light") document.body.classList.add("light-mode");
    themeBtn.textContent = document.body.classList.contains("light-mode") ? "dark mode" : "light mode";

    themeBtn.addEventListener("click", function() {
      document.body.classList.toggle("light-mode");
      const isLight = document.body.classList.contains("light-mode");
      themeBtn.textContent = isLight ? "dark mode" : "light mode";
      localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
    });
    setInterval(showTime, 1000);

// ===== Navigation =====
    function showTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(el => el.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  btn.classList.add("active");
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
document.getElementById("stopwatch").textContent = `${hrs}:${mins}:${secs}`;
}

document.getElementById("startBtn").onclick = () => {
  if (swInterval) return;
  swInterval = setInterval(() => {
    swSeconds++;
    renderStopwatch();
  }, 1000);
};

document.getElementById("pauseBtn").onclick = () => {
  clearInterval(swInterval);
  swInterval = null;
};

document.getElementById("resetBtn").onclick = () => {
  clearInterval(swInterval);
  swInterval = null;
  swSeconds = 0;
  renderStopwatch();
};

// ===== Timer =====
let timerRemaining = 60;
let timerInterval = null;

function renderTimer() {
  const mins = String(Math.floor(timerRemaining / 60)).padStart(2, "0");
  const secs = String(timerRemaining % 60).padStart(2, "0");
  document.getElementById("timerDisplay").textContent = `${mins}:${secs}`;
}

function syncTimerInputs() {
  const mins = Math.max(0, Number(document.getElementById("timerMin").value) || 0);
  const secs = Math.min(59, Math.max(0, Number(document.getElementById("timerSec").value) || 0));
  timerRemaining = mins * 60 + secs;
  renderTimer();
}

document.getElementById("timerMin").addEventListener("input", syncTimerInputs);
document.getElementById("timerSec").addEventListener("input", syncTimerInputs);

document.getElementById("timerStartBtn").onclick = () => {
  if (timerInterval) return;
  if (timerRemaining <= 0) syncTimerInputs();
  if (timerRemaining <= 0) return;

  timerInterval = setInterval(() => {
    timerRemaining--;
    renderTimer();
    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      playTimerBeep();
    }
  }, 1000);
};

document.getElementById("timerPauseBtn").onclick = () => {
  clearInterval(timerInterval);
  timerInterval = null;
};

document.getElementById("timerResetBtn").onclick = () => {
  clearInterval(timerInterval);
  timerInterval = null;
  syncTimerInputs();
};

renderTimer();
const menuBtn = document.getElementById("menuBtn");
const menuDropdown = document.getElementById("menuDropdown");

menuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  menuDropdown.classList.toggle("open");
});

document.addEventListener("click", () => {
  menuDropdown.classList.remove("open");
});
// ===== Timer Presets =====
const PRESET_KEY = "digitalClockTimerMin";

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

function applyPreset(minutes) {
  clearInterval(timerInterval);
  timerInterval = null;

  document.getElementById("timerMin").value = minutes;
  document.getElementById("timerSec").value = 0;
  timerRemaining = minutes * 60;
  renderTimer();

  localStorage.setItem(PRESET_KEY, String(minutes));
}

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    applyPreset(Number(btn.dataset.preset));
  });
});

const savedPreset = Number(localStorage.getItem(PRESET_KEY));
if (savedPreset > 0) {
  applyPreset(savedPreset);
}

// ===== Stopwatch Laps =====
(() => {
  const lapBtn = document.getElementById("LapBtn");
  const lapList = document.getElementById("lapList");
  const stopwatchEl = document.getElementById("stopwatch");
  const resetBtn = document.getElementById("resetBtn");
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

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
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

  function buildWheel(el, values, formatFn, onSelect) {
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

    if (uniqueDays.length === 7) {
      return "Everyday";
    }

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

  function setWheelValue(el, values, targetVal) {
    const idx = Math.max(0, values.indexOf(targetVal));
    el.scrollTop = idx * ITEM_H;
    Array.from(el.children).forEach((child, i) => child.classList.toggle("selected", i === idx));
  }

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const mins = Array.from({ length: 60 }, (_, i) => i);
  const ampms = ["AM", "PM"];

  buildWheel(hourWheel, hours, (v) => `${v} h`, (v) => (selHour = v));
  buildWheel(minWheel, mins, (v) => `${String(v).padStart(2, "0")} min`, (v) => (selMin = v));
  buildWheel(ampmWheel, ampms, (v) => v, (v) => (selAmPm = v));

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
      setWheelValue(hourWheel, hours, selHour);
      setWheelValue(minWheel, mins, selMin);
      setWheelValue(ampmWheel, ampms, selAmPm);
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
      setWheelValue(hourWheel, hours, selHour);
      setWheelValue(minWheel, mins, selMin);
      setWheelValue(ampmWheel, ampms, selAmPm);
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
