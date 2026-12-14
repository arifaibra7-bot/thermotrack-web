import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  onValue,
  off
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBLio_F-3MeBGZE7EpVZnuN0ThupHsmioA",
  authDomain: "thermotrack-web.firebaseapp.com",
  databaseURL: "https://thermotrack-web-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "thermotrack-web",
  storageBucket: "thermotrack-web.firebasestorage.app",
  messagingSenderId: "724073806597",
  appId: "1:724073806597:web:ed992f237a9e46280f956c",
  measurementId: "G-R9KX8LNVR7"
};

const loginScreen = document.getElementById("login-screen");
const deviceScreen = document.getElementById("device-screen");
const dashboardScreen = document.getElementById("dashboard-screen");
const btnGoogleLogin = document.getElementById("btn-google-login");
const loginError = document.getElementById("login-error");

let auth = null;
let db = null;
let provider = null;
let currentDeviceId = localStorage.getItem("thermotrack_device_id") || "";
let activeMeasurementsRef = null;
let allRecords = [];
let currentRange = "today";
let tempChart = null;

function showScreen(name) {
  loginScreen.classList.add("hidden");
  deviceScreen.classList.add("hidden");
  dashboardScreen.classList.add("hidden");

  if (name === "login") loginScreen.classList.remove("hidden");
  if (name === "device") deviceScreen.classList.remove("hidden");
  if (name === "dashboard") dashboardScreen.classList.remove("hidden");
}

btnGoogleLogin.addEventListener("click", async () => {
  loginError.textContent = "";
  if (!auth || !provider) {
    loginError.textContent = "Firebase belum siap. Cek kembali firebaseConfig di app.js.";
    return;
  }

  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Google Login Error:", err);
    loginError.textContent = `Gagal login (${err.code || "error"}): ${err.message}`;
  }
});

try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getDatabase(app);
  provider = new GoogleAuthProvider();

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      showScreen("login");
      return;
    }

    const photo =
      user.photoURL ||
      "https://ui-avatars.com/api/?name=" + encodeURIComponent(user.displayName || "User");

    document.getElementById("pair-user-photo").src = photo;
    document.getElementById("pair-user-name").textContent = user.displayName || user.email;
    document.getElementById("user-photo").src = photo;
    document.getElementById("user-name-top").textContent = user.displayName || "User";
    document.getElementById("user-display-name").textContent =
      (user.displayName || "Operator").split(" ")[0];

    if (currentDeviceId) {
      connectToDevice(currentDeviceId);
    } else {
      showScreen("device");
    }
  });
} catch (err) {
  console.error("Init Error:", err);
  loginError.textContent = "Error inisialisasi Firebase: " + err.message;
}

document.getElementById("device-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const inputId = document.getElementById("input-device-id").value.trim().toUpperCase();
  const errorEl = document.getElementById("device-error");
  errorEl.textContent = "";

  if (!inputId || !db) return;

  try {
    const deviceSnap = await get(ref(db, `devices/${inputId}`));
    if (!deviceSnap.exists()) {
      errorEl.textContent = `Device ID "${inputId}" belum terdaftar di database.`;
      return;
    }

    localStorage.setItem("thermotrack_device_id", inputId);
    currentDeviceId = inputId;
    connectToDevice(inputId);
  } catch (err) {
    errorEl.textContent = "Gagal memeriksa perangkat: " + err.message;
  }
});

function connectToDevice(deviceId) {
  showScreen("dashboard");
  document.getElementById("active-device-label").textContent = deviceId;

  const todayStr = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  document.getElementById("today-date-label").textContent = todayStr;
  document.getElementById("summary-date").textContent = todayStr;

  if (activeMeasurementsRef) {
    off(activeMeasurementsRef);
  }

  activeMeasurementsRef = ref(db, `devices/${deviceId}/measurements`);
  onValue(activeMeasurementsRef, (snapshot) => {
    const raw = snapshot.val();
    allRecords = raw
      ? Object.entries(raw)
          .map(([key, item]) => ({
            id: key,
            suhu: parseFloat(item.suhu ?? 0),
            jarak: parseFloat(item.jarak ?? 0),
            timestamp: item.timestamp ? Number(item.timestamp) : Date.now()
          }))
          .sort((a, b) => a.timestamp - b.timestamp)
      : [];

    renderDashboard();
  });
}

function renderDashboard() {
  const totalCount = allRecords.length;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayRecords = allRecords.filter((r) => r.timestamp >= startOfToday);

  document.getElementById("val-total").textContent = `${totalCount} Data`;
  document.getElementById("val-hari-ini").textContent = `${todayRecords.length} Data`;

  if (totalCount > 0) {
    const latest = allRecords[totalCount - 1];
    document.getElementById("val-suhu").textContent = `${latest.suhu.toFixed(1)} °C`;
    document.getElementById("val-jarak").textContent = `${latest.jarak.toFixed(1)} cm`;

    const dt = new Date(latest.timestamp);
    document.getElementById("val-waktu").textContent =
      dt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) +
      " • " +
      dt.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });

    const badgeSuhu = document.getElementById("badge-suhu");
    if (latest.suhu > 37.5) {
      badgeSuhu.textContent = "Tinggi";
      badgeSuhu.className = "pill red";
    } else {
      badgeSuhu.textContent = "Normal";
      badgeSuhu.className = "pill green";
    }

    const badgeJarak = document.getElementById("badge-jarak");
    if (latest.jarak >= 3.0 && latest.jarak <= 7.0) {
      badgeJarak.textContent = "Aman";
      badgeJarak.className = "pill blue";
    } else {
      badgeJarak.textContent = "Jarak Kurang Tepat";
      badgeJarak.className = "pill red";
    }
  }

  const filtered = filterRecordsByRange(allRecords, currentRange);
  updateSummary(filtered);
  updateChart(filtered);
  updateTable(allRecords);
}

function filterRecordsByRange(records, range) {
  const now = Date.now();
  if (range === "today") {
    const d = new Date();
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return records.filter((r) => r.timestamp >= start);
  }
  const days = range === "7days" ? 7 : 30;
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return records.filter((r) => r.timestamp >= cutoff);
}

function updateSummary(records) {
  document.getElementById("sum-count").textContent = `${records.length} Data`;
  if (records.length === 0) {
    document.getElementById("sum-avg").textContent = "-- °C";
    document.getElementById("sum-max").textContent = "-- °C";
    document.getElementById("sum-min").textContent = "-- °C";
    return;
  }

  const temps = records.map((r) => r.suhu);
  const avg = temps.reduce((a, b) => a + b, 0) / temps.length;
  const max = Math.max(...temps);
  const min = Math.min(...temps);

  document.getElementById("sum-avg").textContent = `${avg.toFixed(1)} °C`;
  document.getElementById("sum-max").textContent = `${max.toFixed(1)} °C`;
  document.getElementById("sum-min").textContent = `${min.toFixed(1)} °C`;
}

function updateChart(records) {
  const ctx = document.getElementById("tempChart").getContext("2d");
  const labels = records.map((r) =>
    new Date(r.timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  );
  const values = records.map((r) => r.suhu);

  if (tempChart) {
    tempChart.destroy();
  }

  tempChart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Suhu (°C)",
          data: values,
          borderColor: "#1d4ed8",
          backgroundColor: "rgba(37, 99, 235, 0.12)",
          fill: true,
          tension: 0.35,
          pointRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { min: 34, max: 41 }
      }
    }
  });
}

function updateTable(records) {
  const tbody = document.getElementById("history-tbody");
  const latestTen = [...records].reverse().slice(0, 10);

  if (latestTen.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-row">Belum ada data pengukuran. Tekan tombol SAVE pada alat.</td></tr>`;
    return;
  }

  tbody.innerHTML = latestTen
    .map((item, idx) => {
      const dt = new Date(item.timestamp);
      const tgl = dt.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
      const wkt = dt.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
      const isNormal = item.suhu <= 37.5 && item.jarak >= 3.0 && item.jarak <= 7.0;

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${tgl}</td>
          <td>${wkt}</td>
          <td><strong>${item.suhu.toFixed(1)}</strong></td>
          <td>${item.jarak.toFixed(1)}</td>
          <td><span class="pill ${isNormal ? "green" : "red"}">${isNormal ? "Normal" : "Periksa"}</span></td>
        </tr>
      `;
    })
    .join("");
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentRange = btn.dataset.range;
    renderDashboard();
  });
});

document.getElementById("btn-print-pdf").addEventListener("click", () => {
  window.print();
});

document.getElementById("btn-switch-device").addEventListener("click", () => {
  localStorage.removeItem("thermotrack_device_id");
  currentDeviceId = "";
  showScreen("device");
});

async function handleLogout() {
  localStorage.removeItem("thermotrack_device_id");
  currentDeviceId = "";
  if (auth) await signOut(auth);
  showScreen("login");
}

document.getElementById("btn-logout").addEventListener("click", handleLogout);
document.getElementById("btn-logout-early").addEventListener("click", handleLogout);