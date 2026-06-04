    console.log("[App-Core] Script mulai dimuat...");

    try {
        window.THINGER_USERNAME = typeof THINGER_USERNAME_DASHBOARD !== 'undefined' ? THINGER_USERNAME_DASHBOARD : "c4h10";
        window.DEVICE_ID = typeof CURRENT_THINGER_DEVICE_ID !== 'undefined' ? CURRENT_THINGER_DEVICE_ID : "grow-matic";
        window.THINGER_TOKEN = typeof THINGER_API_TOKEN_DASHBOARD !== 'undefined' ? THINGER_API_TOKEN_DASHBOARD : "";
        window.BUCKET_ID = typeof CURRENT_BUCKET_ID !== 'undefined' ? CURRENT_BUCKET_ID : "bucket_grow1";
    } catch (e) {
        console.warn("[App-Core] Gagal memuat variabel konfigurasi, menggunakan default.");
        window.THINGER_USERNAME = "c4h10";
        window.DEVICE_ID = "grow-matic";
        window.THINGER_TOKEN = "";
        window.BUCKET_ID = "bucket_grow1";
    }

    const MYSQL_URL = "/api/schedules";
    const PROXY_URL = "/api/proxy";

    console.log(`[App-Core] Konfigurasi Aktif - User: ${window.THINGER_USERNAME}, Device: ${window.DEVICE_ID}`);

    if (localStorage.getItem("isLoggedIn") !== "true") {
        window.location.href = "index.html";
    }

    async function updateRealtimeData() {
        if (!window.axios) return;

        try {
            const response = await axios.get(`${PROXY_URL}/sensor?device_id=${window.DEVICE_ID}`);
            
            const data = response.data;
            const payload = data.out !== undefined ? data.out : data;
            
            if (payload && typeof payload === 'object') {
                const suhuEl = document.getElementById('suhu-value');
                const humEl = document.getElementById('kelembaban-value');
                
                const temp = payload.temperature ?? payload.temp ?? payload.suhu ?? payload.Temperature;
                const hum = payload.humidity ?? payload.hum ?? payload.kelembaban ?? payload.Humidity;

                if (suhuEl && temp !== undefined) suhuEl.innerText = parseFloat(temp).toFixed(1);
                if (humEl && hum !== undefined) humEl.innerText = parseFloat(hum).toFixed(0);

                if (temp !== undefined && hum !== undefined) {
                    addToRealtimeChart(temp, hum);
                }
            }
        } catch (error) {
            console.error(`[App-Core] Gagal ambil sensor via proxy (${window.DEVICE_ID}):`, error.message);
        }
    }

    async function thingerControl(resource, status, statusElementId) {
        if (!window.axios) {
            console.error("[App-Core] Axios tidak tersedia untuk kontrol");
            return;
        }
        try {
            const targetResource = resource.toLowerCase();
            const response = await axios.post(`${PROXY_URL}/control`, {
                device_id: window.DEVICE_ID,
                resource: targetResource,
                value: status
            });

            if (response.status === 200 || response.status === 204) {
                const el = document.getElementById(statusElementId);
                if (el) {
                    el.innerText = status ? "Status: ON" : "Status: OFF";
                    el.style.color = status ? "#00BFA5" : "";
                }

                // --- Catat log ke database jika yang dikontrol adalah pompa ---
                if (targetResource === 'relay') {
                    const deviceNames = {
                        'grow-matic':  'Alat 1 (Tempat 1)',
                        'grow_matic':  'Alat 1 (Tempat 1)',
                        'grow_matic2': 'Alat 2 (Tempat 1)',
                        'grow_matic3': 'Alat 3 (Tempat 2)',
                        'grow_matic4': 'Alat 4 (Tempat 2)',
                    };
                    const deviceName = deviceNames[window.DEVICE_ID] || window.DEVICE_ID;
                    try {
                        await axios.post('/api/log-pompa', {
                            device_id: window.DEVICE_ID,
                            device_name: deviceName,
                            status: status ? 'ON' : 'OFF',
                            triggered_by: 'manual'
                        });
                        console.log(`[PumpLog] Log berhasil disimpan: ${deviceName} -> ${status ? 'ON' : 'OFF'}`);
                    } catch (logErr) {
                        console.warn('[PumpLog] Gagal menyimpan log (tidak kritis):', logErr.message);
                    }
                }
            }
        } catch (error) {
            console.error(`[App-Core] Gagal kontrol ${resource} di ${window.DEVICE_ID}:`, error.message);
        }
    }

    async function syncControlStates() {
        if (!window.axios) return;
        const resources = ['relay', 'auto_mode', 'schedule_mode'];
        for (const res of resources) {
            try {
                const response = await axios.get(`${PROXY_URL}/resource?device_id=${window.DEVICE_ID}&resource=${res}`);
                const data = response.data;
                const val = data.out !== undefined ? data.out : data;
                
                const toggleId = res === 'relay' ? 'pompa-toggle' : res === 'auto_mode' ? 'auto-mode-toggle' : 'schedule-mode-toggle';
                const statusId = res === 'relay' ? 'relay-status' : res === 'auto_mode' ? 'auto-mode-status' : 'schedule-mode-status';
                
                const toggle = document.getElementById(toggleId);
                if (toggle) toggle.checked = (val === true);
                
                const statusText = document.getElementById(statusId);
                if (statusText) {
                    statusText.innerText = val ? "Status: ON" : "Status: OFF";
                    statusText.style.color = val ? "#00BFA5" : "";
                }
            } catch (e) {}
        }
    }

    var myChart = null;

    function initChart() {
        const canvas = document.getElementById('consumption-chart');
        if (!canvas) return;
        const existingChart = Chart.getChart(canvas);
        if (existingChart) existingChart.destroy();
        
        myChart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: { labels: [], datasets: [
                { label: 'Suhu (°C)', borderColor: '#26c6da', backgroundColor: 'rgba(38, 198, 218, 0.1)', fill: true, data: [] },
                { label: 'Kelembaban (%)', borderColor: '#ff7043', backgroundColor: 'rgba(255, 112, 67, 0.1)', fill: true, data: [] }
            ]},
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: false } } }
        });
    }

    function addToRealtimeChart(temp, hum) {
        if (!myChart) return;
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        myChart.data.labels.push(now);
        myChart.data.datasets[0].data.push(temp);
        myChart.data.datasets[1].data.push(hum);
        if (myChart.data.labels.length > 15) {
            myChart.data.labels.shift();
            myChart.data.datasets[0].data.shift();
            myChart.data.datasets[1].data.shift();
        }
        myChart.update('none');
    }

    async function refreshSchedules() {
        if (!window.axios) return;
        const listEl = document.getElementById('schedule-list');
        if (!listEl) return;
        try {
            const response = await axios.get(`${MYSQL_URL}?esp_device_id=${window.DEVICE_ID}`);
            if (response.data.success) {
                listEl.innerHTML = response.data.schedules.length ? "" : "<li>Tidak ada jadwal</li>";
                response.data.schedules.forEach(s => {
                    const li = document.createElement('li');
                    li.innerHTML = `<span>${String(s.start_hour).padStart(2,'0')}:${String(s.start_minute).padStart(2,'0')} - ${String(s.end_hour).padStart(2,'0')}:${String(s.end_minute).padStart(2,'0')}</span><button onclick="deleteSchedule('${s.schedule_id}')"><i class="fas fa-trash"></i></button>`;
                    listEl.appendChild(li);
                });
            }
        } catch (e) {}
    }

    async function deleteSchedule(id) {
        if (!confirm("Hapus jadwal?")) return;
        await axios.post(`${MYSQL_URL}/delete`, { esp_device_id: window.DEVICE_ID, schedule_id: Number(id) });
        refreshSchedules();
    }

    async function handleAddSchedule(e) {
        e.preventDefault();
        const data = {
            esp_device_id: window.DEVICE_ID,
            schedule_id: Date.now(),
            start_hour: parseInt(document.getElementById('start-hour').value),
            start_minute: parseInt(document.getElementById('start-minute').value),
            end_hour: parseInt(document.getElementById('end-hour').value),
            end_minute: parseInt(document.getElementById('end-minute').value)
        };
        const response = await axios.post(MYSQL_URL, data);
        if (response.data.success) { e.target.reset(); refreshSchedules(); }
    }

    document.addEventListener('DOMContentLoaded', () => {
        initChart();
        updateRealtimeData();
        refreshSchedules();
        syncControlStates();

        const form = document.getElementById('add-schedule-form');
        if (form) form.addEventListener('submit', handleAddSchedule);

        setInterval(updateRealtimeData, 5000);
        setInterval(refreshSchedules, 60000);
    });

    function logout() { localStorage.clear(); window.location.href = "index.html"; }