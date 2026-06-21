(function () {
  "use strict";
  const config = window.YUINOVA_CONFIG;
  const questions = window.YUINOVA_QUESTIONS;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const state = { active: false, counting: false, countdownTimer: null, list: [], questionIndex: 0, unitIndex: 0, unitInput: "", correct: 0, typed: 0, startedAt: 0, timer: null };

  const screens = { start: $("#start-screen"), test: $("#test-screen"), result: $("#result-screen") };
  $("#question-count").textContent = config.questionCount;
  $("#total-number").textContent = config.questionCount;
  $(".official-link").href = config.officialUrl;

  function show(name) {
    Object.entries(screens).forEach(([key, el]) => el.classList.toggle("active", key === name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function shuffle(source) {
    const result = [...source];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function begin() {
    Object.assign(state, { active: true, counting: false, countdownTimer: null, list: shuffle(questions).slice(0, config.questionCount), questionIndex: 0, unitIndex: 0, unitInput: "", correct: 0, typed: 0, startedAt: 0 });
    $("#countdown-overlay").classList.remove("active");
    clearInterval(state.timer);
    state.timer = setInterval(updateLiveStats, 250);
    show("test");
    renderQuestion();
    updateLiveStats();
  }

  function startCountdown() {
    if (state.counting || state.active) return;
    state.counting = true;
    let remaining = 3;
    $("#countdown-number").textContent = remaining;
    $("#countdown-overlay").classList.add("active");
    clearInterval(state.countdownTimer);
    state.countdownTimer = setInterval(() => {
      remaining--;
      if (remaining > 0) {
        $("#countdown-number").textContent = remaining;
        $("#countdown-number").classList.remove("pulse");
        void $("#countdown-number").offsetWidth;
        $("#countdown-number").classList.add("pulse");
      } else {
        clearInterval(state.countdownTimer);
        begin();
      }
    }, 1000);
  }

  function cancelCountdown() {
    clearInterval(state.countdownTimer);
    state.counting = false;
    state.countdownTimer = null;
    $("#countdown-overlay").classList.remove("active");
  }

  function currentQuestion() { return state.list[state.questionIndex]; }

  function renderQuestion() {
    const q = currentQuestion();
    $("#kana-line").textContent = q.kana;
    $("#current-number").textContent = state.questionIndex + 1;
    $("#progress-bar").style.width = `${(state.questionIndex / state.list.length) * 100}%`;
    renderRomaji();
  }

  function renderRomaji() {
    const q = currentQuestion();
    $("#romaji-line").innerHTML = q.units.map((unit, index) => {
      const canonical = unit.romaji[0];
      if (index < state.unitIndex) return `<span class="typed">${canonical}</span>`;
      if (index > state.unitIndex) return `<span>${canonical}</span>`;
      const done = canonical.slice(0, state.unitInput.length);
      const rest = canonical.slice(state.unitInput.length);
      return `<span class="current"><i>${done}</i>${rest}</span>`;
    }).join("");
  }

  function handleKey(event) {
    if (!state.active || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (!/^[a-z-]$/.test(key)) return;
    event.preventDefault();
    if (!state.startedAt) state.startedAt = performance.now();
    state.typed++;
    const unit = currentQuestion().units[state.unitIndex];
    const next = state.unitInput + key;
    const matches = unit.romaji.filter((option) => option.startsWith(next));
    if (!matches.length) {
      $("#prompt-card").classList.remove("mistake");
      void $("#prompt-card").offsetWidth;
      $("#prompt-card").classList.add("mistake");
      updateLiveStats();
      return;
    }
    state.correct++;
    state.unitInput = next;
    const completed = matches.find((option) => option === next);
    if (completed) {
      state.unitIndex++;
      state.unitInput = "";
      $("#mascot").classList.remove("tap");
      void $("#mascot").offsetWidth;
      $("#mascot").classList.add("tap");
      if (state.unitIndex >= currentQuestion().units.length) {
        state.questionIndex++;
        state.unitIndex = 0;
        if (state.questionIndex >= state.list.length) return finish();
        renderQuestion();
      } else renderRomaji();
    } else renderRomaji();
    updateLiveStats();
  }

  function metrics() {
    const seconds = state.startedAt ? Math.max((performance.now() - state.startedAt) / 1000, 0.1) : 0;
    const minutes = seconds / 60;
    return {
      wpm: minutes ? Math.round((state.correct / 5) / minutes) : 0,
      accuracy: state.typed ? (state.correct / state.typed) * 100 : 100,
      seconds
    };
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.round(seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }

  function updateLiveStats() {
    const m = metrics();
    $("#live-wpm").textContent = m.wpm;
    $("#live-accuracy").innerHTML = `${Math.round(m.accuracy)}<small>%</small>`;
    $("#live-keystrokes").textContent = state.typed;
    $("#live-time").textContent = formatTime(m.seconds);
  }

  function finish() {
    state.active = false;
    clearInterval(state.timer);
    $("#progress-bar").style.width = "100%";
    const m = metrics();
    const expected = state.list.reduce((sum, q) => sum + q.units.reduce((n, u) => n + u.romaji[0].length, 0), 0);
    const s = config.score;
    const score = Math.round(Math.min(m.wpm / s.targetWpm, 1) * s.speedWeight + Math.min(s.targetSeconds / Math.max(m.seconds, 1), 1) * s.timeWeight + (m.accuracy / 100) * s.accuracyWeight + Math.min(state.correct / expected, 1) * s.volumeWeight);
    const rank = config.ranks.find((item) => score >= item.min);
    const record = { id: Date.now(), date: new Date().toISOString(), score, wpm: m.wpm, accuracy: Math.round(m.accuracy * 10) / 10, keystrokes: state.typed, seconds: Math.round(m.seconds), rank: rank.label };
    saveRecord(record);
    $("#result-rank").textContent = rank.label;
    $("#rank-message").textContent = rank.message;
    $("#result-score").innerHTML = `${score}<small>/100</small>`;
    $("#result-wpm").textContent = m.wpm;
    $("#result-accuracy").textContent = `${record.accuracy}%`;
    $("#result-keystrokes").textContent = state.typed;
    $("#result-time").textContent = formatTime(record.seconds);
    show("result");
  }

  function readHistory() {
    try { return JSON.parse(localStorage.getItem(config.storageKey)) || []; } catch (_) { return []; }
  }
  function saveRecord(record) {
    const records = [record, ...readHistory()].slice(0, 30);
    localStorage.setItem(config.storageKey, JSON.stringify(records));
    renderHistory();
  }
  function renderHistory() {
    const records = readHistory();
    $("#clear-history").hidden = !records.length;
    if (!records.length) {
      $("#history-content").innerHTML = `<div class="empty-history"><strong>まだ記録はありません</strong><span>最初のチャレンジを始めてみましょう。</span></div>`;
      return;
    }
    const dtf = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    $("#history-content").innerHTML = `<div class="history-list">${records.map((r) => `<article><div class="mini-rank">${r.rank}</div><time>${dtf.format(new Date(r.date))}</time><div><small>SCORE</small><strong>${r.score}</strong></div><div><small>WPM</small><strong>${r.wpm}</strong></div><div><small>正確度</small><strong>${r.accuracy}%</strong></div><div><small>TIME</small><strong>${r.seconds == null ? "--" : formatTime(r.seconds)}</strong></div></article>`).join("")}</div>`;
  }

  $("#start-button").addEventListener("click", startCountdown);
  $("#retry-button").addEventListener("click", startCountdown);
  $("#quit-button").addEventListener("click", () => { state.active = false; clearInterval(state.timer); show("start"); });
  $$('[data-go-home]').forEach((button) => button.addEventListener("click", () => { cancelCountdown(); state.active = false; clearInterval(state.timer); show("start"); renderHistory(); }));
  $("#clear-history").addEventListener("click", () => { if (confirm("このブラウザに保存された履歴を削除しますか？")) { localStorage.removeItem(config.storageKey); renderHistory(); } });
  window.addEventListener("keydown", handleKey);
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Space" || event.repeat || !screens.start.classList.contains("active")) return;
    event.preventDefault();
    startCountdown();
  });
  renderHistory();
})();
