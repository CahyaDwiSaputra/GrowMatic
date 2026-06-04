const THINGER_USERNAME = THINGER_USERNAME_DASHBOARD;
const THINGER_DEVICE_ID = CURRENT_THINGER_DEVICE_ID;
const THINGER_API_TOKEN = THINGER_API_TOKEN_DASHBOARD;
let thingerServerUrl = "backend.thinger.io";
try {
    const payloadStr = THINGER_API_TOKEN.split('.')[1];
    if (payloadStr) {
        const payload = JSON.parse(atob(payloadStr));
        if (payload.svr) thingerServerUrl = payload.svr;
    }
} catch (e) {
    console.warn("Gagal mem-parsing server dari token di script.js");
}
const THINGER_BASE_URL = `https://${thingerServerUrl}/v3/users/${THINGER_USERNAME}/devices/${THINGER_DEVICE_ID}`;

const MYSQL_BACKEND_URL = "/api/schedules";

const USER_ROLE = localStorage.getItem("userRole") || 'pengguna';

/**
 * --- 
 * @returns {boolean}
 */
const isRestrictedUser = () => USER_ROLE === 'pengguna';

const elements = {
    suhuValue: document.getElementById("suhu-value"),
    kelembabanValue: document.getElementById("kelembaban-value"),
    relayStatus: document.getElementById("relay-status"),
    autoModeStatus: document.getElementById("auto-mode-status"),
    scheduleModeStatus: document.getElementById("schedule-mode-status"),
    pompaToggle: document.getElementById("pompa-toggle"),
    autoModeToggle: document.getElementById("auto-mode-toggle"),
    scheduleModeToggle: document.getElementById("schedule-mode-toggle"),
    scheduleList: document.getElementById("schedule-list"),
    addScheduleForm: document.getElementById("add-schedule-form"),
    startHourInput: document.getElementById("start-hour"),
    startMinuteInput: document.getElementById("start-minute"),
    endHourInput: document.getElementById("end-hour"),
    endMinuteInput: document.getElementById("end-minute"),
    consumptionChart: null
};

// --- VARIABEL GLOBAL ---
let currentControlMode = 'manual';
const ESP_DEVICE_ID = THINGER_DEVICE_ID; // Digunakan untuk mengidentifikasi perangkat di backend MySQL

// ====================================================================
// === MANAJEMEN DATA & KONEKSI (CLOUD & BACKEND) =====================
// ====================================================================

/**
 * Mengambil data awal sensor dan status kontrol dari Thinger.io.
 */
async function fetchInitialDataFromCloud() {
    // ... (Fungsi ini tidak perlu diubah)
    showToast("Sinkronisasi dengan cloud...");
     try {
         const headers = { Authorization: `Bearer ${THINGER_API_TOKEN}` };
         const [sensorRes, relayRes, autoModeRes, scheduleModeRes] = await Promise.all([
             axios.get(`${THINGER_BASE_URL}/resources/sensor`, { headers }),
             axios.get(`${THINGER_BASE_URL}/resources/relay`, { headers }),
             axios.get(`${THINGER_BASE_URL}/resources/auto_mode`, { headers }),
             axios.get(`${THINGER_BASE_URL}/resources/schedule_mode`, { headers })
         ]);

         let mode = "manual";
         if (autoModeRes.data === true) mode = "auto";
         else if (scheduleModeRes.data === true) mode = "schedule";

         const combinedData = {
             temperature: sensorRes.data.temperature,
             humidity: sensorRes.data.humidity,
             relay_state: relayRes.data,
             control_mode: mode
         };
         updateUI(combinedData);
         updateChart(combinedData.temperature, combinedData.humidity);
         showToast("Data berhasil disinkronkan.");
     } catch (error) {
         console.error("Error fetching initial data from Thinger.io:", error);
         showToast("Gagal mengambil data dari cloud.", true);
     } finally {
         refreshAllSchedulesFromBackend();
     }
}

/**
 * Mengambil data sensor saja dari Thinger.io secara berkala.
 */
async function fetchSensorDataOnly() {
    // ... (Fungsi ini tidak perlu diubah)
    try {
         const headers = { Authorization: `Bearer ${THINGER_API_TOKEN}` };
         const sensorRes = await axios.get(`${THINGER_BASE_URL}/resources/sensor`, { headers });
         const { temperature, humidity } = sensorRes.data;

         if (temperature !== undefined) elements.suhuValue.innerText = temperature.toFixed(1);
         if (humidity !== undefined) elements.kelembabanValue.innerText = humidity.toFixed(0);

         updateChart(temperature, humidity);
     } catch (error) {
         console.error("Silent error fetching sensor data:", error.message);
     }
}

/**
 * Memuat semua jadwal dari backend dan memperbarui UI.
 */
async function refreshAllSchedulesFromBackend() {
    // ... (Fungsi ini tidak perlu diubah)
    showToast("Memuat jadwal dari database...");
     try {
         const response = await axios.get(`${MYSQL_BACKEND_URL}?esp_device_id=${ESP_DEVICE_ID}`);
         if (response.data.success) {
             renderSchedules(response.data.schedules);
             showToast("Jadwal berhasil dimuat.");
         } else {
             throw new Error(response.data.message);
         }
     } catch (error) {
         console.error("Gagal memuat jadwal dari backend:", error);
         showToast("Gagal memuat jadwal dari database.", true);
         renderSchedules([]);
     }
}

// ====================================================================
// === PEMBARUAN UI ===================================================
// ====================================================================
function updateUI(data) {
    if (data.temperature !== undefined) elements.suhuValue.innerText = data.temperature.toFixed(1);
    if (data.humidity !== undefined) elements.kelembabanValue.innerText = data.humidity.toFixed(0);
    if (data.relay_state !== undefined) {
        elements.relayStatus.innerText = `Status: ${data.relay_state ? "ON" : "OFF"}`;
        elements.pompaToggle.checked = data.relay_state;
    }
    if (data.control_mode !== undefined) {
        currentControlMode = data.control_mode;
        const isAuto = currentControlMode === 'auto';
        const isSchedule = currentControlMode === 'schedule';
        const isManual = !isAuto && !isSchedule;

        elements.autoModeToggle.checked = isAuto;
        elements.scheduleModeToggle.checked = isSchedule;

        elements.autoModeStatus.innerText = `Status: ${isAuto ? "ON" : "OFF"}`;
        elements.scheduleModeStatus.innerText = `Status: ${isSchedule ? "ON" : "OFF"}`;

        // --- PERUBAHAN: Tambahkan `isRestrictedUser()` sebagai kondisi untuk menonaktifkan tombol ---
        // Tombol akan nonaktif JIKA (pengguna dibatasi) ATAU (logika aplikasi normal memerlukannya).
        elements.pompaToggle.disabled = isRestrictedUser() || !isManual;
        elements.autoModeToggle.disabled = isRestrictedUser() || isSchedule;
        elements.scheduleModeToggle.disabled = isRestrictedUser() || isAuto;
    }
}

function renderSchedules(schedules) {
    elements.scheduleList.innerHTML = "";
    if (!schedules || schedules.length === 0) {
        elements.scheduleList.innerHTML = `<li class="no-schedule">Tidak ada jadwal yang diatur.</li>`;
        return;
    }
    schedules.sort((a, b) => (a.start_hour * 60 + a.start_minute) - (b.start_hour * 60 + b.start_minute));

    schedules.forEach(schedule => {
        const listItem = document.createElement("li");
        const startTime = `${String(schedule.start_hour).padStart(2, '0')}:${String(schedule.start_minute).padStart(2, '0')}`;
        const endTime = `${String(schedule.end_hour).padStart(2, '0')}:${String(schedule.end_minute).padStart(2, '0')}`;
        
        // --- PERUBAHAN: Buat tombol hapus nonaktif jika pengguna dibatasi ---
        listItem.innerHTML = `
            <span>${startTime} - ${endTime}</span>
            <button class="delete-schedule-btn" data-schedule-id="${schedule.schedule_id}" ${isRestrictedUser() ? 'disabled' : ''}>
                <i class="fas fa-trash-alt"></i>
            </button>
        `;

        // --- PERUBAHAN: Hanya tambahkan event listener jika pengguna TIDAK dibatasi ---
        if (!isRestrictedUser()) {
            listItem.querySelector('.delete-schedule-btn').addEventListener('click', (e) => {
                const id = e.currentTarget.getAttribute('data-schedule-id');
                deleteSchedule(id);
            });
        }
        
        elements.scheduleList.appendChild(listItem);
    });
}

// ====================================================================
// === KONTROL PERANGKAT & JADWAL =====================================
// ====================================================================

// ... (Tidak ada perubahan pada fungsi sendCommandToCloud, addSchedule, deleteSchedule, setControlMode)
// Fungsi-fungsi ini tidak akan bisa dipanggil oleh user yang dibatasi karena tombolnya sudah dinonaktifkan.

async function sendCommandToCloud(resource, value) {
    try {
        await axios.post(`${THINGER_BASE_URL}/resources/${resource}`, value, {
            headers: { Authorization: `Bearer ${THINGER_API_TOKEN}`, 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error(`Gagal mengirim perintah ke ${resource}:`, error);
        showToast(`Gagal mengirim perintah ke cloud.`, true);
        fetchInitialDataFromCloud();
    }
}

async function addSchedule(event) {
    event.preventDefault();
    const newSchedule = {
        esp_device_id: ESP_DEVICE_ID,
        schedule_id: Date.now(),
        start_hour: parseInt(elements.startHourInput.value),
        start_minute: parseInt(elements.startMinuteInput.value),
        end_hour: parseInt(elements.endHourInput.value),
        end_minute: parseInt(elements.endMinuteInput.value)
    };

    showToast("Menambahkan jadwal...");
    try {
        const response = await axios.post(MYSQL_BACKEND_URL, newSchedule);
        if (response.data.success) {
            showToast("Jadwal berhasil ditambahkan!");
            elements.addScheduleForm.reset();
            refreshAllSchedulesFromBackend();
        } else {
            throw new Error(response.data.message);
        }
    } catch (error) {
        console.error("Gagal menambah jadwal:", error);
        showToast(`Error: ${error.message}`, true);
    }
}

async function deleteSchedule(scheduleId) {
    showToast("Menghapus jadwal...");
    try {
        const response = await axios.post(`${MYSQL_BACKEND_URL}/delete`, {
            esp_device_id: ESP_DEVICE_ID,
            schedule_id: Number(scheduleId)
        });
        if (response.data.success) {
            showToast("Jadwal berhasil dihapus!");
            refreshAllSchedulesFromBackend();
        } else {
            throw new Error(response.data.message);
        }
    } catch (error) {
        console.error("Gagal menghapus jadwal:", error);
        showToast(`Error: ${error.message}`, true);
    }
}

function setControlMode(newMode) {
    if (currentControlMode === newMode) return;
    const oldMode = currentControlMode;
    if (newMode === 'auto') {
        sendCommandToCloud('auto_mode', true);
    } else if (newMode === 'schedule') {
        sendCommandToCloud('schedule_mode', true);
    } else { // manual
        if (oldMode === 'auto') sendCommandToCloud('auto_mode', false);
        if (oldMode === 'schedule') sendCommandToCloud('schedule_mode', false);
    }
    updateUI({ control_mode: newMode });
}


// ====================================================================
// === INISIALISASI APLIKASI ==========================================
// ====================================================================

window.addEventListener('DOMContentLoaded', () => {
    // --- PERUBAHAN: Tambahkan blok untuk menonaktifkan form tambah jadwal ---
    if (isRestrictedUser()) {
        // Nonaktifkan semua elemen di dalam form
        const formElements = elements.addScheduleForm.elements;
        for (let i = 0; i < formElements.length; i++) {
            formElements[i].disabled = true;
        }
        // Beri style agar terlihat nonaktif
        elements.addScheduleForm.style.opacity = '0.6';
        elements.addScheduleForm.style.cursor = 'not-allowed';
        elements.addScheduleForm.title = 'Anda tidak memiliki izin untuk menambahkan jadwal.';
    }

    elements.pompaToggle.addEventListener('click', (e) => {
        if (currentControlMode !== 'manual') {
            e.preventDefault();
            showToast(`Nonaktifkan Mode ${currentControlMode.toUpperCase()} dahulu.`, true);
            return;
        }
        const isOn = e.target.checked;
        elements.relayStatus.innerText = `Status: ${isOn ? "ON" : "OFF"}`;
        sendCommandToCloud('relay', isOn);
    });

    elements.autoModeToggle.addEventListener('click', (e) => setControlMode(e.target.checked ? 'auto' : 'manual'));
    elements.scheduleModeToggle.addEventListener('click', (e) => setControlMode(e.target.checked ? 'schedule' : 'manual'));

    elements.addScheduleForm.addEventListener('submit', addSchedule);

    initializeChart();
    fetchInitialDataFromCloud();

    setInterval(fetchSensorDataOnly, 10000);
    setInterval(refreshAllSchedulesFromBackend, 60000);
});

// ... (Fungsi utilitas showToast, initializeChart, updateChart tidak perlu diubah)
function showToast(message, isWarning = false) {
    const toastContainer = document.querySelector('.toast-container') || document.createElement('div');
    if (!document.querySelector('.toast-container')) {
        toastContainer.className = 'toast-container';
        document.body.appendChild(toastContainer);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${isWarning ? 'warning' : ''}`;
    toast.innerText = message;
    toastContainer.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentElement) toast.parentElement.removeChild(toast);
        }, 500);
    }, 3000);
}

function initializeChart() {
    const canvas = document.getElementById("consumption-chart");
    if (!canvas) return;

    // Destroy chart lama jika sudah ada di canvas ini (fix: Canvas already in use)
    const existingChart = Chart.getChart(canvas);
    if (existingChart) {
        existingChart.destroy();
    }

    const ctx = canvas.getContext("2d");
    elements.consumptionChart = new Chart(ctx, {
        type: "line",
        data: {
            labels: [],
            datasets: [{
                label: "Suhu (°C)",
                data: [],
                borderColor: "rgba(0, 191, 165, 1)",
                borderWidth: 2,
                tension: 0.1,
                fill: false
            }, {
                label: "Kelembaban (%)",
                data: [],
                borderColor: "rgba(255, 112, 67, 1)",
                borderWidth: 2,
                tension: 0.1,
                fill: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    type: 'time',
                    time: {
                        unit: 'second',
                        displayFormats: {
                            second: 'HH:mm:ss'
                        }
                    },
                    title: {
                        display: true,
                        text: 'Waktu'
                    }
                },
                y: {
                    beginAtZero: false,
                    title: {
                        display: true,
                        text: 'Nilai'
                    }
                }
            }
        }
    });
}

function updateChart(temperature, humidity) {
    const chart = elements.consumptionChart;
    const now = new Date();
    chart.data.labels.push(now);
    chart.data.datasets[0].data.push(temperature);
    chart.data.datasets[1].data.push(humidity);
    const maxDataPoints = 20;
    if (chart.data.labels.length > maxDataPoints) {
        chart.data.labels.shift();
        chart.data.datasets[0].data.shift();
        chart.data.datasets[1].data.shift();
    }
    chart.update();
}