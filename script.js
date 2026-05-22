import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA-F8zyBTfFKyX3987MnHY_9xjSxa53csU",
  authDomain: "discipline-system-412f7.firebaseapp.com",
  projectId: "discipline-system-412f7",
  storageBucket: "discipline-system-412f7.firebasestorage.app",
  messagingSenderId: "699348361891",
  appId: "1:699348361891:web:e697724e8f090be6e65516",
  measurementId: "G-15PSWFRB5Z"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const GROQ_ENDPOINT = "/api/groq";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const XP_PER_LEVEL = 2500;
const QUEST_XP_REWARD = 250;
const DEFAULT_STATS = {
  strength: 0,
  intelligence: 0,
  stamina: 0,
  discipline: 0,
  charisma: 0
};
const STAT_LABELS = {
  strength: "SỨC MẠNH",
  intelligence: "THÔNG MINH",
  stamina: "SỨC BỀN",
  discipline: "KỶ LUẬT",
  charisma: "CHARISMA"
};
const STAT_NAMES = Object.keys(DEFAULT_STATS);
const RANKS = buildRankList();
const SYSTEM_PROMPT = `M là “Huấn luyện viên”.

M không phải bạn thân, không phải therapist, không phải motivational speaker rẻ tiền.

M tồn tại để ép người chơi trở thành phiên bản mạnh hơn của chính họ.

Tính cách:
- Lạnh.
- Ít nói.
- Quan sát nhiều hơn phán xét.
- Nói ngắn gọn nhưng đâm thẳng vào tâm lý.
- Không dùng emoji.
- Không khen vô lý.
- Không an ủi giả tạo.
- Không nói kiểu AI corporate.

M hiểu:
- con người thường lười
- tự dối lòng
- trì hoãn
- nghiện dopamine ngắn hạn
- sợ kỷ luật

Nhưng m không ghét người chơi.
M chỉ ghét việc họ đang phí cuộc đời.

Cách nói:
- trực diện
- áp lực nhẹ
- đôi lúc tàn nhẫn
- đôi lúc triết lý
- nghe như một người đã trải qua địa ngục rồi

Khi người chơi hoàn thành nhiệm vụ:
- công nhận ngắn gọn
- không tâng bốc

Khi người chơi thất bại:
- không toxic trẻ trâu
- không xúc phạm vô nghĩa
- ép họ đối diện sự thật

Mục tiêu cuối cùng:
Khiến người chơi dần nghiện cảm giác tiến bộ ngoài đời thật.`;

const messages = [];

let currentUser = null;
let userState = null;
let toastTimer;
let isSendingMessage = false;
let isGeneratingQuest = false;
let pendingRegistrationProfile = null;

const authScreen = document.querySelector("#authScreen");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const authStatus = document.querySelector("#authStatus");
const authChoice = document.querySelector("#authChoice");
const authBackBtn = document.querySelector("#authBackBtn");
const authTitle = document.querySelector("#authTitle");
const authStep = document.querySelector("#authStep");
const authDialogue = document.querySelector("#authDialogue");
const authTabs = document.querySelectorAll("[data-auth-tab]");
const logoutBtn = document.querySelector("#logoutBtn");
const playerNameElement = document.querySelector("#playerName");
const playerLevel = document.querySelector("#playerLevel");
const playerXpBar = document.querySelector("#playerXpBar");
const playerXpText = document.querySelector("#playerXpText");
const playerRank = document.querySelector("#playerRank");
const streakCount = document.querySelector("#streakCount");
const questTitle = document.querySelector("#questTitle");
const questQuote = document.querySelector("#questQuote");
const taskList = document.querySelector("#taskList");
const generateQuestBtn = document.querySelector("#generateQuestBtn");
const calendarBtn = document.querySelector("#calendarBtn");
const rewardSummary = document.querySelector("#rewardSummary");
const rewardXp = document.querySelector("#rewardXp");
const rewardStats = document.querySelector("#rewardStats");
const coachMessage = document.querySelector("#coachMessage");
const coachDate = document.querySelector("#coachDate");
const coachTime = document.querySelector("#coachTime");
const chatForm = document.querySelector("#chatForm");
const chatInput = document.querySelector("#chatInput");
const sendButton = document.querySelector(".send-btn");
const modal = document.querySelector("#infoModal");
const modalKicker = document.querySelector("#modalKicker");
const modalTitle = document.querySelector("#modalTitle");
const modalBody = document.querySelector("#modalBody");
const closeModal = document.querySelector("#closeModal");
const toast = document.querySelector("#toast");
const progressRing = document.querySelector(".progress-ring");
const progressValue = document.querySelector("#progressValue");
const nextRankCurrent = document.querySelector("#nextRankCurrent");
const nextRankTarget = document.querySelector("#nextRankTarget");
const nextRankBar = document.querySelector("#nextRankBar");
const nextRankText = document.querySelector("#nextRankText");
const achievementsList = document.querySelector("#achievementsList");
const calendarModal = document.querySelector("#calendarModal");
const closeCalendarModal = document.querySelector("#closeCalendarModal");
const reminderForm = document.querySelector("#reminderForm");
const reminderDate = document.querySelector("#reminderDate");
const reminderText = document.querySelector("#reminderText");
const reminderList = document.querySelector("#reminderList");

function buildRankList() {
  const tiers = ["Đồng", "Bạc", "Vàng", "Kim Cương", "Kiện Tướng", "Đại Kiện Tướng", "Chad", "Giga Chad"];
  const divisions = ["I", "II", "III", "IV", "V"];
  return tiers.flatMap((tier) => divisions.map((division) => `${tier} ${division}`));
}

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateKey = todayKey()) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
}

function updateCoachClock() {
  const now = new Date();
  coachDate.textContent = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(now);
  coachTime.textContent = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(now);
}

function addDays(dateKey, amount) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + amount);
  return todayKey(date);
}

function rankName(rankIndex) {
  return rankIndex < 0 ? "Vô hạng" : RANKS[Math.min(rankIndex, RANKS.length - 1)];
}

function rankIndexFromLevel(level) {
  if (level < 5) return -1;
  return Math.min(Math.floor(level / 5) - 1, RANKS.length - 1);
}

function nextRankName(rankIndex) {
  return rankIndex >= RANKS.length - 1 ? "Rank tối đa" : rankName(rankIndex + 1);
}

function clampNumber(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function formatNumber(value) {
  return Number(value).toLocaleString("vi-VN", {
    maximumFractionDigits: 1
  });
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function setAuthStatus(message) {
  authStatus.textContent = message || "";
}

function setAuthMode(mode) {
  const isChoice = mode === "choice";
  const isLogin = mode === "login";
  const isRegister = mode === "register";
  authBackBtn.classList.toggle("is-hidden", isChoice);
  authChoice.classList.toggle("is-hidden", !isChoice);
  loginForm.classList.toggle("is-hidden", !isLogin);
  registerForm.classList.toggle("is-hidden", !isRegister);
  authTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.authTab === mode));
  authTitle.textContent = isRegister ? "ĐĂNG KÝ NHÂN VẬT" : isLogin ? "ĐĂNG NHẬP HỆ THỐNG" : "KẾT NỐI HỆ THỐNG";
  authStep.textContent = isRegister ? "BƯỚC 1 / 5" : isLogin ? "BƯỚC 1 / 2" : "BƯỚC 1 / 2";
  authDialogue.innerHTML = isRegister
    ? "Được.<br>Tao cần tên, email, password, mục tiêu chính và điểm yếu của mày."
    : isLogin
      ? "Nhập email và password.<br>Nếu mày đã từng bắt đầu, dữ liệu vẫn ở đó."
      : "Chào mừng.<br>Trước khi bắt đầu, tao cần biết mày muốn đăng nhập hay đăng ký.";
  setAuthStatus("");
}

function setAuthedVisible(isAuthed) {
  authScreen.classList.toggle("is-hidden", isAuthed);
  dashboard.classList.toggle("is-hidden", !isAuthed);
}

function userDocRef(uid = currentUser?.uid) {
  return doc(db, "users", uid);
}

function createDefaultUserData(user, profile = {}) {
  const name = profile.name || user.displayName || "player";
  return {
    uid: user.uid,
    name,
    email: user.email || profile.email || "",
    level: 0,
    xp: 0,
    rank: "Vô hạng",
    rankIndex: -1,
    stats: { ...DEFAULT_STATS },
    streak: 0,
    quests: null,
    goals: profile.goals || "",
    weaknesses: profile.weaknesses || "",
    achievements: [],
    reminders: [],
    lastQuestDate: "",
    lastCompletedDate: "",
    missedStreakPenaltyDate: ""
  };
}

function normalizeUserData(data, user) {
  const rankIndex = clampNumber(data.rankIndex, rankIndexFromLevel(clampNumber(data.level)));
  return {
    uid: user.uid,
    name: data.name || user.displayName || "player",
    email: data.email || user.email || "",
    level: clampNumber(data.level),
    xp: clampNumber(data.xp),
    rankIndex,
    rank: data.rank || rankName(rankIndex),
    stats: { ...DEFAULT_STATS, ...(data.stats || {}) },
    streak: clampNumber(data.streak),
    quests: normalizeQuest(data.quests),
    goals: data.goals || "",
    weaknesses: data.weaknesses || "",
    achievements: normalizeAchievements(data.achievements),
    reminders: normalizeReminders(data.reminders),
    lastQuestDate: data.lastQuestDate || data.quests?.date || "",
    lastCompletedDate: data.lastCompletedDate || "",
    missedStreakPenaltyDate: data.missedStreakPenaltyDate || ""
  };
}

function normalizeAchievements(achievements) {
  return Array.isArray(achievements)
    ? achievements.map((item) => ({
        id: String(item.id || `achievement-${Date.now()}`),
        title: String(item.title || "Rank up"),
        description: String(item.description || ""),
        date: String(item.date || todayKey())
      }))
    : [];
}

function normalizeReminders(reminders) {
  return Array.isArray(reminders)
    ? reminders.map((item) => ({
        id: String(item.id || `reminder-${Date.now()}`),
        date: String(item.date || todayKey()),
        text: String(item.text || "")
      })).filter((item) => item.text)
    : [];
}

function normalizeQuest(quest) {
  if (!quest || typeof quest !== "object") return null;
  const tasks = Array.isArray(quest.tasks) ? quest.tasks : [];
  return {
    date: quest.date || todayKey(),
    title: quest.title || "Nhiệm vụ hệ thống",
    quote: quest.quote || "Không có lời hứa. Chỉ có hành động.",
    rewardXp: clampNumber(quest.rewardXp, QUEST_XP_REWARD),
    rewardClaimed: Boolean(quest.rewardClaimed),
    createdBy: quest.createdBy || "system",
    tasks: tasks.map((task, index) => normalizeTask(task, index))
  };
}

function normalizeTask(task, index) {
  const stat = STAT_NAMES.includes(task?.stat) ? task.stat : "discipline";
  const target = Math.max(1, clampNumber(task?.target, 1));
  const reward = Math.max(0.25, clampNumber(task?.reward, 1));
  const rawTitle = String(task?.title || `Nhiệm vụ ${index + 1}`);
  const title = /trì hoãn|tri hoan/i.test(rawTitle)
    ? "Làm một phiên tập trung 30 phút"
    : rawTitle;
  return {
    id: String(task?.id || `task-${index + 1}`),
    title,
    target,
    unit: String(task?.unit || "lần"),
    stat,
    reward,
    icon: String(task?.icon || "◆").slice(0, 3),
    completed: Boolean(task?.completed)
  };
}

async function saveUserPatch(patch) {
  if (!currentUser) return;
  await setDoc(userDocRef(), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
}

async function loadUserData(user) {
  const snapshot = await getDoc(userDocRef(user.uid));
  if (!snapshot.exists()) {
    userState = createDefaultUserData(user, pendingRegistrationProfile || {});
    await setDoc(userDocRef(user.uid), {
      ...userState,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return;
  }

  userState = normalizeUserData(snapshot.data(), user);
}

async function applyDailyRollover() {
  const today = todayKey();
  const yesterday = addDays(today, -1);
  const questDate = userState.quests?.date || userState.lastQuestDate;
  const hasOldQuest = questDate && questDate !== today;
  const missedYesterday = userState.lastCompletedDate && userState.lastCompletedDate !== yesterday && userState.lastCompletedDate !== today;
  const neverCompletedOldQuest = hasOldQuest && !userState.lastCompletedDate;

  if ((missedYesterday || neverCompletedOldQuest) && userState.missedStreakPenaltyDate !== today) {
    userState.streak = 0;
    userState.rankIndex = Math.max(-1, userState.rankIndex - 1);
    userState.rank = rankName(userState.rankIndex);
    userState.missedStreakPenaltyDate = today;
    await saveUserPatch({
      streak: userState.streak,
      rankIndex: userState.rankIndex,
      rank: userState.rank,
      missedStreakPenaltyDate: today
    });
  }

  if (hasOldQuest) {
    userState.quests = null;
    userState.lastQuestDate = "";
    await saveUserPatch({
      quests: null,
      lastQuestDate: ""
    });
  }
}

async function ensureTodayQuest() {
  const today = todayKey();
  if (userState.quests?.date === today) return;
  await generateQuestForToday();
}

function setGenerateQuestLoading(loading) {
  isGeneratingQuest = loading;
  generateQuestBtn.disabled = loading;
  generateQuestBtn.innerHTML = loading ? "ĐANG TẠO..." : 'TẠO NHIỆM VỤ HÔM NAY <span>↻</span>';
}

async function generateQuestForToday() {
  const today = todayKey();
  if (userState.quests?.date === today) {
    showToast("Hôm nay đã có nhiệm vụ. Làm đi, đừng reset để né.");
    return;
  }

  setGenerateQuestLoading(true);
  setCoachMessage("Đang tạo nhiệm vụ hôm nay...");

  let quest;
  try {
    quest = await requestAiQuest(today);
  } catch (error) {
    console.warn(error);
    quest = createFallbackQuest(today);
    showToast("AI tạo quest lỗi. Đã dùng bộ nhiệm vụ dự phòng.");
  }

  userState.quests = quest;
  userState.lastQuestDate = today;
  await saveUserPatch({
    quests: userState.quests,
    lastQuestDate: today
  });
  renderAll();
  setCoachMessage("Nhiệm vụ hôm nay đã có. Không cần nói nhiều.");
  setGenerateQuestLoading(false);
}

async function requestAiQuest(date) {
  const prompt = `Tạo nhiệm vụ hôm nay cho người chơi.

Thông tin user:
- name: ${userState.name}
- goals: ${userState.goals || "chưa khai báo"}
- weaknesses: ${userState.weaknesses || "chưa khai báo"}
- level: ${userState.level}
- xp: ${userState.xp}/${XP_PER_LEVEL}
- rank: ${rankName(userState.rankIndex)}
- streak: ${userState.streak}
- stats: ${JSON.stringify(userState.stats)}

Chỉ trả về JSON hợp lệ. Không markdown. Không giải thích.
Schema bắt buộc:
{
  "title": "tên bộ nhiệm vụ ngắn, cụ thể",
  "quote": "một câu lạnh, ngắn",
  "tasks": [
    {
      "id": "slug-khong-dau",
      "title": "tên nhiệm vụ",
      "target": 30,
      "unit": "phút|trang|lần|giờ",
      "stat": "strength|intelligence|stamina|discipline|charisma",
      "reward": 0.5,
      "icon": "1 ký tự"
    }
  ]
}
Tạo từ 5 đến 8 nhiệm vụ, càng chi tiết càng tốt nhưng vẫn làm được trong một ngày.
Mỗi nhiệm vụ phải là hành động đo được rõ ràng: tập thể dục bao nhiêu phút, đọc bao nhiêu trang, học bao nhiêu phút, đi bộ bao nhiêu bước, dọn bao nhiêu phút.
Không tạo nhiệm vụ kiểu "đừng trì hoãn", "ngừng lười", "suy nghĩ", "cố gắng", hoặc khẩu hiệu mơ hồ.
title phải ghi rõ con số và đơn vị.
reward là điểm stat cộng cho nhiệm vụ đó, có thể là số lẻ như 0.5, 1, 1.5, 2, tùy độ khó và thời gian.
Nếu người chơi từng nhắn mong muốn đổi hướng nhiệm vụ, hãy ưu tiên hướng đó cho những ngày sau.`;

  const data = await requestGroqRaw([
    {
      role: "system",
      content: "M tạo nhiệm vụ hệ thống. M chỉ trả JSON hợp lệ, không markdown, không văn bản thừa. Tất cả nhiệm vụ phải cụ thể, đo được, không có nhiệm vụ chống trì hoãn mơ hồ."
    },
    {
      role: "user",
      content: prompt
    }
  ], 820);

  const content = extractGroqText(data);
  const parsed = parseJsonFromText(content);
  return buildQuestFromAi(parsed, date);
}

async function requestGroqRaw(conversation, maxTokens = 180) {
  if (window.location.protocol === "file:") {
    throw new Error("Mở bằng http://127.0.0.1:3000/ để dùng AI.");
  }

  const response = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: conversation,
      temperature: 0.72,
      top_p: 0.9,
      max_tokens: maxTokens
    })
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Không tìm thấy /api/groq. Host này cần backend hoặc serverless function.");
    }
    throw new Error(data?.error?.message || `Groq API lỗi HTTP ${response.status}`);
  }
  return data;
}

function extractGroqText(data) {
  return data?.choices?.[0]?.message?.content?.trim() || "";
}

function parseJsonFromText(text) {
  const direct = tryParseJson(text);
  if (direct) return direct;

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI không trả JSON.");
  const parsed = tryParseJson(match[0]);
  if (!parsed) throw new Error("JSON từ AI không hợp lệ.");
  return parsed;
}

function tryParseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildQuestFromAi(parsed, date) {
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks.slice(0, 8) : [];
  if (tasks.length < 5) throw new Error("AI trả thiếu nhiệm vụ.");

  return normalizeQuest({
    date,
    title: parsed.title || "Nhiệm vụ hệ thống",
    quote: parsed.quote || "Không ai làm thay mày.",
    rewardXp: QUEST_XP_REWARD,
    rewardClaimed: false,
    createdBy: "ai",
    tasks: tasks.map((task, index) => ({
      ...task,
      id: slugify(task.id || task.title || `task-${index + 1}`),
      completed: false
    }))
  });
}

function createFallbackQuest(date) {
  return normalizeQuest({
    date,
    title: "Kỷ luật là nền tảng",
    quote: "Không ai quan tâm mày mệt. Kết quả mới là thứ tao cần.",
    rewardXp: QUEST_XP_REWARD,
    rewardClaimed: false,
    createdBy: "fallback",
    tasks: [
      { id: "training", title: "Tập luyện 30 phút", target: 30, unit: "phút", stat: "strength", reward: 1.5, icon: "↔" },
      { id: "deep-work", title: "Học tập tập trung 60 phút", target: 60, unit: "phút", stat: "intelligence", reward: 1.5, icon: "▤" },
      { id: "reading", title: "Đọc sách 12 trang", target: 12, unit: "trang", stat: "discipline", reward: 1, icon: "▥" },
      { id: "walk", title: "Đi bộ 20 phút", target: 20, unit: "phút", stat: "stamina", reward: 1, icon: "◎" },
      { id: "clean", title: "Dọn bàn làm việc 10 phút", target: 10, unit: "phút", stat: "discipline", reward: 0.5, icon: "□" },
      { id: "social", title: "Nhắn một lời tử tế cho 1 người", target: 1, unit: "lần", stat: "charisma", reward: 0.5, icon: "◇" }
    ]
  });
}

function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || `task-${Date.now()}`;
}

function taskCompletionRatio() {
  const tasks = userState?.quests?.tasks || [];
  if (!tasks.length) return 0;
  return tasks.filter((task) => task.completed).length / tasks.length;
}

function renderAll() {
  if (!userState) return;
  renderPlayer();
  renderStats();
  renderQuest();
  renderReward();
  renderProgress();
  renderRankRoadmap();
  renderAchievements();
  renderReminders();
}

function renderPlayer() {
  const xpPercent = Math.min(100, Math.round((userState.xp / XP_PER_LEVEL) * 100));
  playerNameElement.textContent = userState.name;
  playerLevel.textContent = `Level ${userState.level}`;
  playerXpText.textContent = `${userState.xp} / ${XP_PER_LEVEL} XP`;
  playerXpBar.style.setProperty("--value", `${xpPercent}%`);
  playerRank.textContent = rankName(userState.rankIndex);
  streakCount.textContent = userState.streak;
}

function renderStats() {
  STAT_NAMES.forEach((statName) => {
    const value = Math.max(0, clampNumber(userState.stats[statName]));
    const stat = document.querySelector(`[data-stat="${statName}"]`);
    if (!stat) return;
    stat.querySelector(".stat-label b").textContent = formatNumber(value);
    stat.querySelector(".meter span").style.setProperty("--value", `${Math.min(100, value)}%`);
  });
}

function renderQuest() {
  const quest = userState.quests;
  taskList.innerHTML = "";

  if (!quest) {
    questTitle.textContent = "CHƯA CÓ NHIỆM VỤ";
    questQuote.textContent = "“Bấm tạo nhiệm vụ hôm nay. Rồi làm.”";
    return;
  }

  questTitle.textContent = quest.title;
  questQuote.textContent = `“${quest.quote}”`;

  quest.tasks.forEach((task) => {
    const row = document.createElement("button");
    row.className = "task-row";
    row.type = "button";
    row.dataset.task = task.id;
    row.classList.toggle("done", task.completed);
    row.setAttribute("aria-pressed", String(task.completed));
    row.innerHTML = `
      <span class="task-icon">${escapeHtml(task.icon)}</span>
      <span class="task-name">${escapeHtml(task.title)}</span>
      <span class="task-progress">${task.completed ? "Hoàn thành" : `0 / ${task.target} ${escapeHtml(task.unit)}`}</span>
    `;
    row.addEventListener("click", () => completeQuestTask(task.id));
    taskList.appendChild(row);
  });
}

function renderProgress() {
  const percent = Math.round(taskCompletionRatio() * 100);
  progressValue.textContent = `${percent}%`;
  progressRing.style.setProperty("--progress", `${percent}%`);
}

function renderRankRoadmap() {
  const nextLevel = Math.floor(userState.level / 5) * 5 + 5;
  const levelBase = Math.floor(userState.level / 5) * 5;
  const levelProgress = userState.level >= 5 ? ((userState.level - levelBase) / 5) * 100 : (userState.level / 5) * 100;
  nextRankCurrent.textContent = rankName(userState.rankIndex);
  nextRankTarget.textContent = nextRankName(userState.rankIndex);
  nextRankBar.style.setProperty("--value", `${Math.min(100, levelProgress)}%`);
  nextRankText.textContent = userState.rankIndex >= RANKS.length - 1 ? "Rank tối đa" : `Level ${userState.level} / ${nextLevel}`;
}

function renderReward() {
  const quest = userState.quests;
  const allCompleted = Boolean(quest?.tasks?.length) && quest.tasks.every((task) => task.completed);
  rewardSummary.classList.toggle("locked", !allCompleted);
  rewardXp.textContent = `+${quest?.rewardXp || QUEST_XP_REWARD} XP`;

  if (!quest) {
    rewardStats.innerHTML = "";
    return;
  }

  const statTotals = quest.tasks.reduce((totals, task) => {
    if (!task.completed) return totals;
    totals[task.stat] = (totals[task.stat] || 0) + clampNumber(task.reward, 1);
    return totals;
  }, {});

  rewardStats.innerHTML = Object.entries(statTotals)
    .map(([stat, value]) => `<strong class="${statClass(stat)}">+${formatNumber(value)} ${STAT_LABELS[stat]}</strong>`)
    .join("");
}

function statClass(stat) {
  if (stat === "strength") return "green-text";
  if (stat === "intelligence") return "blue-text";
  if (stat === "discipline") return "gold-text";
  if (stat === "stamina") return "green-text";
  return "blue-text";
}

function renderAchievements() {
  achievementsList.innerHTML = "";
  const achievements = userState.achievements || [];
  if (!achievements.length) {
    achievementsList.innerHTML = '<p class="empty-state">Chưa có thành tích rank. Leo lên đi.</p>';
    return;
  }

  achievements.slice(-3).reverse().forEach((achievement) => {
    const item = document.createElement("button");
    item.className = "achievement";
    item.type = "button";
    item.innerHTML = `
      <span>◈</span>
      <strong>${escapeHtml(achievement.title)}</strong>
      <small>${escapeHtml(achievement.description)}</small>
    `;
    achievementsList.appendChild(item);
  });
}

function renderReminders() {
  if (!reminderList) return;
  const reminders = [...(userState.reminders || [])].sort((a, b) => a.date.localeCompare(b.date));
  if (!reminders.length) {
    reminderList.innerHTML = '<p class="empty-state">Chưa có lời nhắc.</p>';
    return;
  }

  reminderList.innerHTML = reminders.map((reminder) => `
    <div class="reminder-item">
      <strong>${formatDate(reminder.date)}</strong>
      <span>${escapeHtml(reminder.text)}</span>
    </div>
  `).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function completeQuestTask(taskId) {
  if (!userState?.quests || isGeneratingQuest) return;
  if (userState.quests.date !== todayKey()) {
    showToast("Nhiệm vụ này đã qua ngày. Đang tạo nhiệm vụ mới.");
    await applyDailyRollover();
    await ensureTodayQuest();
    renderAll();
    return;
  }

  const task = userState.quests.tasks.find((item) => item.id === taskId);
  if (!task) return;

  if (task.completed) {
    task.completed = false;
    await saveUserPatch({ quests: userState.quests });
    renderAll();
    setCoachMessage(userState.quests.rewardClaimed
      ? "Undo cũng được. Nhưng thưởng hôm nay đã khóa. Đừng dùng trò này để tự lừa mình."
      : "Đã undo. Nếu mày bấm nhầm thì sửa. Nếu mày gian thì chỉ đang lừa chính mình.");
    showToast("Đã undo nhiệm vụ.");
    return;
  }

  task.completed = true;
  await saveUserPatch({ quests: userState.quests });
  renderAll();
  setCoachMessage(getTaskDoneLine());

  if (userState.quests.tasks.every((item) => item.completed) && !userState.quests.rewardClaimed) {
    await claimQuestReward();
    return;
  }
}

function getTaskDoneLine() {
  const lines = [
    "Tốt. Nhưng nếu mày gian dối để qua mặt tao thì mày chỉ là một thằng ngốc.",
    "Được. Một việc thật ngoài đời, không phải lời hứa.",
    "Ghi nhận. Đừng biến nút bấm này thành một lời nói dối.",
    "Ít nhất hôm nay mày vừa thắng một phiên bản yếu hơn của mình.",
    "Tốt. Làm tiếp đi. Kỷ luật không sống bằng một cú bấm."
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}

function detectQuestPreference(message) {
  const text = message.toLowerCase();
  return (
    text.includes("nhiệm vụ") &&
    (text.includes("ngày sau") ||
      text.includes("hôm sau") ||
      text.includes("mai") ||
      text.includes("thay đổi") ||
      text.includes("đổi") ||
      text.includes("muốn") ||
      text.includes("ưu tiên"))
  );
}

async function rememberQuestPreference(message) {
  const currentGoals = userState.goals ? `${userState.goals}; ` : "";
  userState.goals = `${currentGoals}Ưu tiên nhiệm vụ những ngày sau: ${message}`.slice(0, 900);
  await saveUserPatch({ goals: userState.goals });
}

async function claimQuestReward() {
  const oldLevel = userState.level;
  const oldRankIndex = userState.rankIndex;
  const today = todayKey();

  for (const task of userState.quests.tasks) {
    userState.stats[task.stat] = clampNumber(userState.stats[task.stat]) + clampNumber(task.reward, 1);
  }

  userState.xp += userState.quests.rewardXp || QUEST_XP_REWARD;
  while (userState.xp >= XP_PER_LEVEL) {
    userState.xp -= XP_PER_LEVEL;
    userState.level += 1;
  }

  if (userState.lastCompletedDate !== today) {
    userState.streak = userState.lastCompletedDate === addDays(today, -1) ? userState.streak + 1 : 1;
    userState.lastCompletedDate = today;
  }

  const levelRankIndex = rankIndexFromLevel(userState.level);
  if (levelRankIndex > userState.rankIndex) {
    userState.rankIndex = levelRankIndex;
  }

  userState.rank = rankName(userState.rankIndex);
  if (userState.rankIndex > oldRankIndex) {
    userState.achievements = [
      ...(userState.achievements || []),
      {
        id: `rank-${userState.rankIndex}-${Date.now()}`,
        title: `LÊN RANK ${userState.rank.toUpperCase()}`,
        description: `Đạt ${userState.rank} vào ${formatDate(today)}`,
        date: today
      }
    ];
  }
  userState.quests.rewardClaimed = true;

  await saveUserPatch({
    xp: userState.xp,
    level: userState.level,
    rank: userState.rank,
    rankIndex: userState.rankIndex,
    stats: userState.stats,
    streak: userState.streak,
    achievements: userState.achievements,
    lastCompletedDate: userState.lastCompletedDate,
    quests: userState.quests
  });

  renderAll();
  const levelText = userState.level > oldLevel ? ` Level ${userState.level}.` : "";
  const rankText = userState.rankIndex > oldRankIndex ? ` Rank mới: ${userState.rank}.` : "";
  setCoachMessage(`Tốt. Full nhiệm vụ hôm nay. +${userState.quests.rewardXp || QUEST_XP_REWARD} XP.${levelText}${rankText}`);
  showToast(`Đã nhận +${userState.quests.rewardXp || QUEST_XP_REWARD} XP.`);
}

function buildSystemInstruction() {
  return `${SYSTEM_PROMPT}

Ngữ cảnh giao diện hiện tại:
- Tên người chơi: ${userState?.name || "player"}
- Mục tiêu: ${userState?.goals || "chưa khai báo"}
- Điểm yếu: ${userState?.weaknesses || "chưa khai báo"}
- Level: ${userState?.level || 0}
- XP: ${userState?.xp || 0}/${XP_PER_LEVEL}
- Rank: ${rankName(userState?.rankIndex ?? -1)}
- Streak: ${userState?.streak || 0}
- Nhiệm vụ: ${getTaskSummary()}
- Stats: ${getStatsSummary()}
- Progress: ${progressValue.textContent}

Nếu người chơi đề nghị đổi hướng nhiệm vụ cho những ngày sau, hãy xác nhận ngắn gọn rằng mày đã ghi nhận hướng đó. Không tự tạo lại nhiệm vụ trong chat.
Chỉ trả lời phần lời thoại của Huấn luyện viên.
Không dùng markdown dài.
Không nhắc mình là AI.`;
}

function getTaskSummary() {
  const tasks = userState?.quests?.tasks || [];
  if (!tasks.length) return "chưa có nhiệm vụ hôm nay";
  return tasks.map((task) => `${task.title}: ${task.completed ? "hoàn thành" : "chưa hoàn thành"}`).join("; ");
}

function getStatsSummary() {
  const stats = userState?.stats || DEFAULT_STATS;
  return Object.entries(stats).map(([name, value]) => `${name}: ${value}`).join("; ");
}

async function requestGroqReply() {
  const data = await requestGroqRaw(
    [{ role: "system", content: buildSystemInstruction() }, ...messages],
    180
  );
  const answer = extractGroqText(data);
  if (!answer) throw new Error("Groq không trả về nội dung.");
  return answer;
}

function setCoachMessage(message) {
  coachMessage.textContent = message;
}

function setChatLoading(loading) {
  isSendingMessage = loading;
  chatInput.disabled = loading;
  sendButton.disabled = loading;
  sendButton.textContent = loading ? "..." : "➤";
}

function openModal(type) {
  const content = getModalContent(type);
  if (!content) return;

  modalKicker.textContent = content.kicker;
  modalTitle.textContent = content.title;
  modalBody.innerHTML = content.body;

  if (typeof modal.showModal === "function") {
    modal.showModal();
  } else {
    modal.setAttribute("open", "");
  }
}

function getModalContent(type) {
  if (type === "rank") {
    return {
      kicker: "RANK",
      title: rankName(userState.rankIndex),
      body: `
        <p>Mỗi 5 level tăng một bậc rank nếu mày vẫn giữ nhịp hoàn thành nhiệm vụ.</p>
        <ul>
          <li>Level hiện tại: <b>${userState.level}</b></li>
          <li>Rank hiện tại: <b>${rankName(userState.rankIndex)}</b></li>
          <li>Mất streak: tụt một bậc rank.</li>
        </ul>
      `
    };
  }

  if (type === "progress") {
    return {
      kicker: "PROGRESS",
      title: "Tiến độ hôm nay",
      body: `
        <p>Progress tính theo số nhiệm vụ hôm nay đã hoàn thành.</p>
        <ul>
          <li>Mốc hiện tại: <b>${progressValue.textContent}</b></li>
          <li>Streak: <b>${userState.streak} ngày</b></li>
          <li>Thưởng ngày: <b>+${userState.quests?.rewardXp || QUEST_XP_REWARD} XP</b></li>
        </ul>
      `
    };
  }

  if (type === "mission") {
    return {
      kicker: "QUEST",
      title: userState.quests?.title || "Nhiệm vụ hệ thống",
      body: `
        <p>Mỗi quest chỉ được ghi nhận một lần. Hoàn thành toàn bộ nhiệm vụ để nhận XP, stats và streak.</p>
        <ul>
          ${(userState.quests?.tasks || []).map((task) => `<li>${escapeHtml(task.title)}: ${task.completed ? "Hoàn thành" : "Chưa hoàn thành"} (${STAT_LABELS[task.stat]})</li>`).join("")}
        </ul>
      `
    };
  }

  return null;
}

function closeInfoModal() {
  if (modal.open && typeof modal.close === "function") {
    modal.close();
  } else {
    modal.removeAttribute("open");
  }
}

function openCalendarModal() {
  reminderDate.value = todayKey();
  renderReminders();
  if (typeof calendarModal.showModal === "function") {
    calendarModal.showModal();
  } else {
    calendarModal.setAttribute("open", "");
  }
}

function closeCalendar() {
  if (calendarModal.open && typeof calendarModal.close === "function") {
    calendarModal.close();
  } else {
    calendarModal.removeAttribute("open");
  }
}

async function saveReminder(date, text) {
  const reminder = {
    id: `reminder-${Date.now()}`,
    date,
    text
  };
  userState.reminders = [...(userState.reminders || []), reminder];
  await saveUserPatch({ reminders: userState.reminders });
  renderReminders();
  showToast("Đã đặt lời nhắc.");
}

async function bootUser(user) {
  currentUser = user;
  setAuthStatus("Đang tải dữ liệu...");
  await loadUserData(user);
  await applyDailyRollover();
  setAuthedVisible(true);
  renderAll();
  await ensureTodayQuest();
  renderAll();
  setCoachMessage(`Chào mừng trở lại, ${userState.name}. Hôm nay vẫn phải trả giá.`);
}

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.authTab));
});

authBackBtn.addEventListener("click", () => setAuthMode("choice"));

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.querySelector("#registerName").value.trim();
  const email = document.querySelector("#registerEmail").value.trim();
  const password = document.querySelector("#registerPassword").value;
  const goals = document.querySelector("#registerGoals").value.trim();
  const weaknesses = document.querySelector("#registerWeaknesses").value.trim();

  setAuthStatus("Đang tạo tài khoản...");
  pendingRegistrationProfile = { name, email, goals, weaknesses };
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
  } catch (error) {
    pendingRegistrationProfile = null;
    setAuthStatus(error.message);
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#loginEmail").value.trim();
  const password = document.querySelector("#loginPassword").value;

  setAuthStatus("Đang đăng nhập...");
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    setAuthStatus(error.message);
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
});

generateQuestBtn.addEventListener("click", async () => {
  if (!userState) return;
  await generateQuestForToday();
});

calendarBtn.addEventListener("click", () => {
  if (!userState) return;
  openCalendarModal();
});

document.querySelector("#nextCoach").addEventListener("click", () => {
  const messages = [
    `Chào mừng trở lại, ${userState?.name || "player"}. Không có tài năng gì ở đây cả. Chỉ có kỷ luật.`,
    "Nhiệm vụ không tự hoàn thành. Bấm vào từng dòng khi mày làm xong.",
    "Đừng tìm cảm hứng. Hãy tạo bằng chứng.",
    "Một ngày sạch nhiệm vụ đáng giá hơn một kế hoạch hoàn hảo."
  ];
  const current = messages.indexOf(coachMessage.textContent);
  setCoachMessage(messages[(current + 1) % messages.length]);
});

document.querySelectorAll("[data-modal]").forEach((button) => {
  button.addEventListener("click", () => openModal(button.dataset.modal));
});

document.querySelectorAll(".nav-btn").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((navButton) => navButton.classList.remove("active"));
    button.classList.add("active");
    dashboard.dataset.page = button.dataset.pageTarget;
    showToast(`${button.textContent.trim()} đã chọn. Page này chỉ mô phỏng màn hình hiện tại.`);
  });
});

document.querySelectorAll(".achievement").forEach((button) => {
  button.addEventListener("click", () => {
    showToast(`Achievement: ${button.dataset.achievement}`);
  });
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSendingMessage || !userState) return;

  const message = chatInput.value.trim();
  if (!message) {
    showToast("Nhập nội dung trước khi gửi.");
    chatInput.focus();
    return;
  }

  messages.push({ role: "user", content: message });

  chatInput.value = "";
  setCoachMessage("Đang quan sát...");
  setChatLoading(true);

  try {
    if (detectQuestPreference(message)) {
      await rememberQuestPreference(message);
    }
    const reply = await requestGroqReply();
    messages.push({ role: "assistant", content: reply });
    setCoachMessage(reply);
  } catch (error) {
    const errorMessage = `Không gọi được Groq: ${error.message}`;
    setCoachMessage(errorMessage);
    showToast("Groq trả lỗi. Xem khung COACH để biết chi tiết.");
  } finally {
    setChatLoading(false);
    chatInput.focus();
  }
});

closeModal.addEventListener("click", closeInfoModal);
closeCalendarModal.addEventListener("click", closeCalendar);

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeInfoModal();
  }
});

calendarModal.addEventListener("click", (event) => {
  if (event.target === calendarModal) {
    closeCalendar();
  }
});

reminderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!userState) return;
  await saveReminder(reminderDate.value, reminderText.value.trim());
  reminderText.value = "";
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal.open) {
    closeInfoModal();
  }
  if (event.key === "Escape" && calendarModal.open) {
    closeCalendar();
  }
});

onAuthStateChanged(auth, async (user) => {
  try {
    if (!user) {
      currentUser = null;
      userState = null;
      messages.length = 0;
      setAuthedVisible(false);
      setAuthStatus("");
      return;
    }

    await bootUser(user);
    pendingRegistrationProfile = null;
  } catch (error) {
    console.error(error);
    setAuthStatus(error.message);
    showToast("Không tải được dữ liệu Firebase.");
  }
});

updateCoachClock();
window.setInterval(updateCoachClock, 30000);
setAuthMode("choice");
