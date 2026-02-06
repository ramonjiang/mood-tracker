const MOOD_LABELS = {
  1: "Very Sad",
  2: "Sad",
  3: "Neutral",
  4: "Happy",
  5: "Very Happy",
};

const MOOD_EMOJI = {
  1: "\u{1F622}",
  2: "\u{1F614}",
  3: "\u{1F610}",
  4: "\u{1F60A}",
  5: "\u{1F601}",
};

let currentYear = new Date().getFullYear();
let allMoods = {};

// --- Init ---
document.addEventListener("DOMContentLoaded", async () => {
  renderDate();
  bindMoodButtons();
  bindNavButtons();
  await loadTodayMood();
  await loadAllMoods();
  renderHeatmap();
  renderStats();
});

// --- Date display ---
function renderDate() {
  const el = document.getElementById("today-date");
  const now = new Date();
  el.textContent = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// --- Mood buttons ---
function bindMoodButtons() {
  const picker = document.getElementById("mood-picker");
  picker.addEventListener("click", async (e) => {
    const btn = e.target.closest(".mood-btn");
    if (!btn) return;
    const level = parseInt(btn.dataset.level);
    await logMood(level);
  });
}

function bindNavButtons() {
  document.getElementById("prev-year").addEventListener("click", () => {
    currentYear--;
    renderHeatmap();
    renderStats();
  });
  document.getElementById("next-year").addEventListener("click", () => {
    currentYear++;
    renderHeatmap();
    renderStats();
  });
}

async function logMood(level) {
  const res = await fetch("/api/moods", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level }),
  });

  if (!res.ok) return;
  const mood = await res.json();

  // Update active state
  document.querySelectorAll(".mood-btn").forEach((b) => b.classList.remove("active"));
  document.querySelector(`.mood-btn[data-level="${level}"]`).classList.add("active");

  // Flash confirmation
  const conf = document.getElementById("confirmation");
  conf.classList.remove("hidden");
  setTimeout(() => conf.classList.add("hidden"), 2000);

  // Update local data and re-render
  allMoods[mood.date] = mood.level;
  renderHeatmap();
  renderStats();
}

async function loadTodayMood() {
  const res = await fetch("/api/moods/today");
  const mood = await res.json();
  if (mood) {
    document.querySelector(`.mood-btn[data-level="${mood.level}"]`).classList.add("active");
  }
}

async function loadAllMoods() {
  const res = await fetch("/api/moods");
  const moods = await res.json();
  allMoods = {};
  moods.forEach((m) => {
    allMoods[m.date] = m.level;
  });
}

// --- Heatmap ---
function renderHeatmap() {
  const grid = document.getElementById("heatmap-grid");
  const monthsEl = document.getElementById("heatmap-months");
  const yearEl = document.getElementById("heatmap-year");
  grid.innerHTML = "";
  monthsEl.innerHTML = "";
  yearEl.textContent = currentYear;

  // Find the first Sunday on or before Jan 1
  const jan1 = new Date(currentYear, 0, 1);
  const startDay = jan1.getDay(); // 0=Sun
  const start = new Date(jan1);
  start.setDate(start.getDate() - startDay);

  // Find the last Saturday on or after Dec 31
  const dec31 = new Date(currentYear, 11, 31);
  const endDay = dec31.getDay();
  const end = new Date(dec31);
  end.setDate(end.getDate() + (6 - endDay));

  // Track months for labels
  const monthPositions = {};
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  let col = 0;
  const cursor = new Date(start);

  while (cursor <= end) {
    for (let row = 0; row < 7; row++) {
      const dateStr = formatDate(cursor);
      const inYear = cursor.getFullYear() === currentYear;
      const level = inYear ? (allMoods[dateStr] || 0) : 0;

      const cell = document.createElement("div");
      cell.className = "heatmap-cell";
      if (inYear && level > 0) {
        cell.dataset.level = level;
      }

      // Dim out-of-year cells
      if (!inYear) {
        cell.style.opacity = "0.15";
      }

      // Tooltip
      const tooltip = document.createElement("span");
      tooltip.className = "tooltip";
      if (inYear && level > 0) {
        tooltip.textContent = `${MOOD_EMOJI[level]} ${MOOD_LABELS[level]} — ${formatDisplayDate(cursor)}`;
      } else if (inYear) {
        tooltip.textContent = `No entry — ${formatDisplayDate(cursor)}`;
      }
      if (inYear) cell.appendChild(tooltip);

      grid.appendChild(cell);

      // Track month start positions
      if (cursor.getDate() === 1 && cursor.getFullYear() === currentYear) {
        monthPositions[cursor.getMonth()] = col;
      }

      cursor.setDate(cursor.getDate() + 1);
    }
    col++;
  }

  // Render month labels
  const totalCols = col;
  MONTHS.forEach((name, i) => {
    const span = document.createElement("span");
    span.textContent = name;
    if (monthPositions[i] !== undefined) {
      span.style.marginLeft = i === 0 ? "0" : undefined;
    }
    monthsEl.appendChild(span);
  });
}

// --- Stats ---
function renderStats() {
  const stats = document.getElementById("stats");
  stats.innerHTML = "";

  const yearMoods = Object.entries(allMoods)
    .filter(([date]) => date.startsWith(String(currentYear)))
    .map(([, level]) => level);

  if (yearMoods.length === 0) {
    stats.innerHTML = `<p style="color: var(--text-muted); text-align: center; grid-column: 1/-1;">No mood data for ${currentYear} yet.</p>`;
    return;
  }

  const avg = yearMoods.reduce((a, b) => a + b, 0) / yearMoods.length;
  const best = Math.max(...yearMoods);
  const totalDays = yearMoods.length;

  // Current streak
  let streak = 0;
  const today = new Date();
  const cursor = new Date(today);
  while (true) {
    const ds = formatDate(cursor);
    if (allMoods[ds]) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Most common mood
  const counts = {};
  yearMoods.forEach((l) => {
    counts[l] = (counts[l] || 0) + 1;
  });
  const mostCommon = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

  const cards = [
    { value: totalDays, label: "Days Logged" },
    { value: `${avg.toFixed(1)}`, label: "Avg Mood" },
    { value: MOOD_EMOJI[mostCommon], label: "Most Common" },
    { value: `${streak}d`, label: "Current Streak" },
  ];

  cards.forEach(({ value, label }) => {
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `<div class="stat-value">${value}</div><div class="stat-label">${label}</div>`;
    stats.appendChild(card);
  });
}

// --- Helpers ---
function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(d) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
