// Install: npm install express axios cors mysql
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const mysql = require('mysql');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// --- Melayani File Frontend (HTML, CSS, JS) ---
app.use(express.static(path.join(__dirname, '../')));

// --- Konfigurasi Database MySQL (Connection Pool) ---
const db = mysql.createPool({
  connectionLimit: 10,
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_growmatic'
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('Koneksi database MySQL gagal:', err);
  } else {
    console.log('Terhubung ke database MySQL (Pool).');
    connection.release();
  }
});

app.post('/api/admin-login', (req, res) => {
  const { username, password } = req.body;

  const sql = 'SELECT * FROM users WHERE username = ? AND password = ?';
  db.query(sql, [username, password], (err, results) => {
    if (err) {
      console.error('Login error:', err);
      return res.status(500).json({ message: 'Server error' });
    }

    if (results.length > 0) {
      // If found
      const { role, id_user, serial_number, serial_number_2 } = results[0];
      res.status(200).json({ message: 'Login successful', admin: results[0], role, id: id_user, serial_number, serial_number_2 });
    } else {
      // Not found
      res.status(401).json({ message: 'Invalid username or password' });
    }
  });
});

app.post('/register', (req, res) => {
  const { username, phone, serial_number, serial_number_2, password } = req.body;

  if (!username || !phone || !serial_number || !password) {
    return res.status(400).json({ message: 'Semua field wajib diisi.' });
  }

  // Cek apakah username atau serial_number sudah ada
  const checkSql = 'SELECT * FROM users WHERE username = ? OR serial_number = ?';
  db.query(checkSql, [username, serial_number], (err, results) => {
    if (err) {
      console.error('Register check error:', err);
      return res.status(500).json({ message: 'Server error' });
    }

    if (results.length > 0) {
      return res.status(400).json({ message: 'Username atau Serial Number sudah digunakan.' });
    }

    // Insert user baru
    const insertSql = 'INSERT INTO users (username, password, phone, serial_number, serial_number_2, role) VALUES (?, ?, ?, ?, ?, "pengguna")';
    db.query(insertSql, [username, password, phone, serial_number, serial_number_2 || null], (err, result) => {
      if (err) {
        console.error('Register insert error:', err);
        return res.status(500).json({ message: 'Gagal melakukan registrasi' });
      }
      res.status(201).json({ message: 'Registrasi berhasil' });
    });
  });
});

const accountTokens = {
    "c4h10": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJUb2tlbl9CYWNrZW5kIiwic3ZyIjoiYXAtc291dGhlYXN0LmF3cy50aGluZ2VyLmlvIiwidXNyIjoiYzRoMTAifQ.weud__unpij0kpWSGdS6adz6Eo8pfoMBVLkPe-nZ-08",
    "c4h10V2": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJUb2tlbl9CYWNrZW5kXzIiLCJzdnIiOiJhcC1zb3V0aGVhc3QuYXdzLnRoaW5nZXIuaW8iLCJ1c3IiOiJjNGgxMFYyIn0.hAg5NIxiXexTe05Lz9ox9CoRwlTBUW9dnPvWDcZBohU",
    "dimas-y": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJ0b2tlbl9iYWNrZW5kMzQiLCJzdnIiOiJhcC1zb3V0aGVhc3QuYXdzLnRoaW5nZXIuaW8iLCJ1c3IiOiJkaW1hcy15In0.CTjHqWCqEkLz7prGlK-6cefDufBmHgDgFwLtyCrrHsg"
};

const deviceUserMapping = {
    "grow-matic": "c4h10",
    "grow_matic": "c4h10",
    "grow_matic2": "c4h10",
    "grow_matic_2": "c4h10",
    "grow_matic3": "c4h10V2",
    "grow_matic_3": "c4h10V2",
    "grow_matic4": "c4h10V2",
    "grow_matic_4": "c4h10V2"
};

// Mapping device_id ke bucket_id
const deviceBucketMapping = {
    "grow-matic": "bucket_grow1",
    "grow_matic": "bucket_grow1",
    "grow_matic2": "bucket_grow2",
    "grow_matic_2": "bucket_grow2",
    "grow_matic3": "bucket_grow3",
    "grow_matic_3": "bucket_grow3",
    "grow_matic4": "bucket_grow4",
    "grow_matic_4": "bucket_grow4"
};
// =================================================================

// =================================================================
// === HELPER: Ambil server dari JWT token =========================
// =================================================================
function getServerFromToken(token) {
    try {
        const payloadStr = token.split('.')[1];
        if (payloadStr) {
            const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString('utf8'));
            if (payload.svr) return payload.svr;
        }
    } catch (e) {}
    return "backend.thinger.io";
}

// =================================================================
// === PROXY ENDPOINTS (Menghindari SSL error di browser) ==========
// =================================================================

// GET sensor data dari device resource (dengan fallback ke bucket)
app.get('/api/proxy/sensor', async (req, res) => {
    const { device_id } = req.query;
    if (!device_id) return res.status(400).json({ success: false, message: 'device_id wajib diisi.' });

    const username = deviceUserMapping[device_id];
    const token = username ? accountTokens[username] : null;
    if (!username || !token) return res.status(404).json({ success: false, message: 'Device tidak dikenal.' });

    const server = getServerFromToken(token);
    const httpsAgent = new (require('https').Agent)({ rejectUnauthorized: false });

    // Coba ambil langsung dari device resource (timeout diperpendek ke 5 detik)
    try {
        const url = `https://${server}/v3/users/${username}/devices/${device_id}/resources/sensor`;
        const response = await axios.get(url, {
            headers: { 'Authorization': `Bearer ${token}` },
            timeout: 5000,
            httpsAgent
        });
        return res.json(response.data);
    } catch (err) {
        const status = err.response ? err.response.status : 502;
        const detail = err.response ? JSON.stringify(err.response.data) : err.message;
        console.warn(`[PROXY][sensor] Device ${device_id} tidak merespons (${status}: ${detail}). Mencoba fallback ke bucket...`);
    }

    // Fallback: ambil data terakhir dari Data Bucket
    const bucketId = deviceBucketMapping[device_id];
    if (!bucketId) {
        return res.status(502).json({ success: false, message: 'Device offline dan tidak ada bucket fallback.' });
    }
    try {
        const bucketUrl = `https://${server}/v1/users/${username}/buckets/${bucketId}/data?items=1&sort=desc`;
        const bucketRes = await axios.get(bucketUrl, {
            headers: { 'Authorization': `Bearer ${token}` },
            timeout: 10000,
            httpsAgent
        });
        // Data bucket dikembalikan sebagai array, ambil item pertama
        const bucketData = bucketRes.data;
        const latest = Array.isArray(bucketData) ? bucketData[0] : (bucketData.buckets ? bucketData.buckets[0] : bucketData);
        if (latest) {
            console.log(`[PROXY][sensor] Fallback bucket berhasil untuk ${device_id}`);
            return res.json({ ...latest, _source: 'bucket' });
        }
        return res.status(502).json({ success: false, message: 'Tidak ada data di bucket.' });
    } catch (bucketErr) {
        const bs = bucketErr.response ? bucketErr.response.status : 502;
        const bd = bucketErr.response ? JSON.stringify(bucketErr.response.data) : bucketErr.message;
        console.error(`[PROXY][sensor] Bucket fallback juga gagal untuk ${device_id}: ${bs} - ${bd}`);
        return res.status(502).json({ success: false, message: `Device offline dan bucket gagal: ${bd}` });
    }
});

app.get('/api/proxy/bucket', async (req, res) => {
    const { device_id, limit = 1000 } = req.query;
    if (!device_id) return res.status(400).json({ success: false, message: 'device_id wajib diisi.' });

    const username = deviceUserMapping[device_id];
    const token = username ? accountTokens[username] : null;
    const bucketId = deviceBucketMapping[device_id];

    if (!username || !token || !bucketId) {
        return res.status(404).json({ success: false, message: 'Device atau bucket tidak dikenal.' });
    }

    const server = getServerFromToken(token);
    const httpsAgent = new (require('https').Agent)({ rejectUnauthorized: false });

    try {
        const bucketUrl = `https://${server}/v1/users/${username}/buckets/${bucketId}/data?items=${limit}&sort=desc`;
        const response = await axios.get(bucketUrl, {
            headers: { 'Authorization': `Bearer ${token}` },
            timeout: 15000,
            httpsAgent
        });
        return res.json({ success: true, data: response.data });
    } catch (err) {
        const status = err.response ? err.response.status : 502;
        const detail = err.response ? JSON.stringify(err.response.data) : err.message;
        console.error(`[PROXY][bucket] ${device_id} -> ${status}: ${detail}`);
        return res.status(502).json({ success: false, message: `Thinger error ${status}: ${detail}` });
    }
});

// GET state resource (relay, auto_mode, schedule_mode)
app.get('/api/proxy/resource', async (req, res) => {
    const { device_id, resource } = req.query;
    if (!device_id || !resource) return res.status(400).json({ success: false, message: 'device_id dan resource wajib diisi.' });

    const username = deviceUserMapping[device_id];
    const token = username ? accountTokens[username] : null;
    if (!username || !token) return res.status(404).json({ success: false, message: 'Device tidak dikenal.' });

    const server = getServerFromToken(token);
    const url = `https://${server}/v3/users/${username}/devices/${device_id}/resources/${resource}`;
    try {
        const response = await axios.get(url, {
            headers: { 'Authorization': `Bearer ${token}` },
            timeout: 10000,
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false })
        });
        res.json(response.data);
    } catch (err) {
        const status = err.response ? err.response.status : 502;
        const detail = err.response ? JSON.stringify(err.response.data) : err.message;
        console.error(`[PROXY][resource] ${device_id}/${resource} -> ${url} | Status: ${status} | Error: ${detail}`);
        res.status(502).json({ success: false, message: `Thinger error ${status}: ${detail}` });
    }
});

// POST control resource (relay, auto_mode, schedule_mode)
app.post('/api/proxy/control', async (req, res) => {
    const { device_id, resource, value } = req.body;
    if (!device_id || !resource) return res.status(400).json({ success: false, message: 'device_id dan resource wajib diisi.' });

    const username = deviceUserMapping[device_id];
    const token = username ? accountTokens[username] : null;
    if (!username || !token) return res.status(404).json({ success: false, message: 'Device tidak dikenal.' });

    const server = getServerFromToken(token);
    try {
        const response = await axios.post(`https://${server}/v3/users/${username}/devices/${device_id}/resources/${resource}`, value, {
            headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
            timeout: 10000,
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false })
        });
        res.status(response.status).json(response.data || { success: true });
    } catch (err) {
        res.status(502).json({ success: false, message: err.message });
    }
});
// =================================================================


/**
 * Mengambil semua jadwal dari database untuk perangkat tertentu.
 * @param {string} espDeviceId - ID perangkat ESP
 * @returns {Promise<Array>} Array objek jadwal
 */
function fetchSchedulesFromDb(espDeviceId) {
    return new Promise((resolve, reject) => {
        const query = 'SELECT schedule_id, start_hour, start_minute, end_hour, end_minute FROM jadwal WHERE esp_device_id = ? ORDER BY start_hour, start_minute ASC';
        db.query(query, [espDeviceId], (err, results) => {
            if (err) {
                return reject(err);
            }
            resolve(results);
        });
    });
}

/**
 * [DIPERBARUI] Mengirim daftar jadwal terbaru ke ESP32.
 * @param {string} espDeviceId - ID perangkat ESP yang akan disinkronkan
 */
async function syncSchedulesToDevice(espDeviceId) {
    // 1. Dapatkan username dan token yang benar berdasarkan espDeviceId
    const username = deviceUserMapping[espDeviceId];
    const token = username ? accountTokens[username] : null;

    if (!username || !token || token.startsWith("GANTI_DENGAN")) {
        console.warn(`PERINGATAN: Kredensial untuk perangkat ${espDeviceId} (user: ${username}) belum diatur. Sinkronisasi dibatalkan.`);
        return;
    }

    try {
        const schedulesArray = await fetchSchedulesFromDb(espDeviceId);
        console.log(`Menyinkronkan ${schedulesArray.length} jadwal ke perangkat ${espDeviceId} (user: ${username})...`);
        
        const schedulesString = JSON.stringify(schedulesArray);
        const payload = { data: schedulesString };

        // 2. Gunakan username dan token yang dinamis untuk URL dan header
        let server = "backend.thinger.io";
        try {
            const payloadStr = token.split('.')[1];
            if (payloadStr) {
                const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString('utf8'));
                if (payload.svr) server = payload.svr;
            }
        } catch (e) {
            console.warn("Gagal decode token server");
        }
        const THINGER_API_URL = `https://${server}/v3/users/${username}/devices/${espDeviceId}/resources/set_schedules`;

        await axios.post(THINGER_API_URL, payload, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json' 
            },
            timeout: 10000
        });
        console.log(`Jadwal untuk ${espDeviceId} berhasil disinkronkan.`);
    } catch (error) {
        console.error(`Error menyinkronkan jadwal ke ${espDeviceId}:`, error.response ? error.response.data : error.message);
    }
}

// ==========================================
// === ENDPOINT API JADWAL (Tidak Berubah) ==
// ==========================================

// Endpoint GET: Mengambil semua jadwal untuk perangkat
app.get('/api/schedules', async (req, res) => {
    const { esp_device_id } = req.query;
    if (!esp_device_id) {
        return res.status(400).json({ success: false, message: 'ID perangkat diperlukan.' });
    }
    try {
        const schedules = await fetchSchedulesFromDb(esp_device_id);
        res.json({ success: true, schedules });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mengambil jadwal dari database.' });
    }
});

// Endpoint POST: Menambahkan jadwal baru
app.post('/api/schedules', (req, res) => {
    const { esp_device_id, schedule_id, start_hour, start_minute, end_hour, end_minute } = req.body;
    if (!esp_device_id || !schedule_id) {
        return res.status(400).json({ success: false, message: 'Data jadwal tidak lengkap.' });
    }
    const query = 'INSERT INTO jadwal (esp_device_id, schedule_id, start_hour, start_minute, end_hour, end_minute) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(query, [esp_device_id, schedule_id, start_hour, start_minute, end_hour, end_minute], (err, result) => {
        if (err) {
            console.error("Error menambah jadwal ke DB:", err);
            return res.status(500).json({ success: false, message: 'Gagal menambah jadwal ke database.' });
        }
        syncSchedulesToDevice(esp_device_id);
        res.status(201).json({ success: true, message: 'Jadwal berhasil ditambahkan.' });
    });
});

// Endpoint POST: Menghapus jadwal
app.post('/api/schedules/delete', (req, res) => {
    const { esp_device_id, schedule_id } = req.body;
    if (!esp_device_id || !schedule_id) {
        return res.status(400).json({ success: false, message: 'ID perangkat atau jadwal tidak lengkap.' });
    }
    const query = 'DELETE FROM jadwal WHERE esp_device_id = ? AND schedule_id = ?';
    db.query(query, [esp_device_id, schedule_id], (err, result) => {
        if (err) {
            console.error("Error menghapus jadwal dari DB:", err);
            return res.status(500).json({ success: false, message: 'Gagal menghapus jadwal.' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
        }
        syncSchedulesToDevice(esp_device_id);
        res.json({ success: true, message: 'Jadwal berhasil dihapus.' });
    });
});

// ...existing code...

/**
 * Mengirim perintah konfigurasi WiFi ke semua perangkat GrowMatic (1-4) via Thinger.io
 */
app.post('/api/set-wifi-global', async (req, res) => {
    const { ssid, password } = req.body;
    if (!ssid) {
        return res.status(400).json({ success: false, message: 'SSID tidak boleh kosong.' });
    }

    // Daftar semua device_id yang ingin dikonfigurasi
    const deviceIds = ["grow-matic", "grow_matic2", "grow_matic3", "grow_matic4"];
    let successCount = 0;
    let errorDevices = [];

    // Kirim perintah ke setiap device
    await Promise.all(deviceIds.map(async (deviceId) => {
        const username = deviceUserMapping[deviceId];
        const token = username ? accountTokens[username] : null;
        if (!username || !token) {
            errorDevices.push(deviceId);
            return;
        }

        let server = "backend.thinger.io";
        try {
            const payloadStr = token.split('.')[1];
            if (payloadStr) {
                const payload = JSON.parse(Buffer.from(payloadStr, 'base64').toString('utf8'));
                if (payload.svr) server = payload.svr;
            }
        } catch (e) {
            console.warn("Gagal decode token server");
        }
        const THINGER_API_URL = `https://${server}/v3/users/${username}/devices/${deviceId}/resources/set_wifi`;
        const payload = { ssid, password };

        try {
            await axios.post(THINGER_API_URL, payload, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            });
            successCount++;
        } catch (err) {
            errorDevices.push(deviceId);
        }
    }));

    if (successCount === deviceIds.length) {
        res.json({ success: true, message: 'Konfigurasi WiFi berhasil dikirim ke semua perangkat.' });
    } else {
        res.status(207).json({
            success: false,
            message: `Gagal mengirim ke perangkat: ${errorDevices.join(', ')}. Berhasil: ${successCount}/${deviceIds.length}`
        });
    }
});

app.post('/api/update-profile', (req, res) => {
    const { id, username, password } = req.body;
    if (!id || !username || !password) {
        return res.status(400).json({ success: false, message: 'Data tidak lengkap.' });
    }
    const sql = 'UPDATE users SET username = ?, password = ? WHERE id_user = ?';
    db.query(sql, [username, password, id], (err, result) => {
        if (err) {
            console.error('Error update profile:', err);
            return res.status(500).json({ success: false, message: 'Gagal update profile.' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
        }
        res.json({ success: true, message: 'Profile berhasil diupdate.' });
    });
});

// Endpoint untuk mengambil data user by id (tidak mengirim password)
app.get('/api/user/:id', (req, res) => {
    const { id } = req.params;
    db.query('SELECT id_user as id, username, role FROM users WHERE id_user = ?', [id], (err, results) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Gagal mengambil data user.' });
        }
        if (results.length === 0) {
            return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
        }
        res.json({ success: true, user: results[0] });
    });
});

// Tambahkan ini agar server bisa menerima data sensor
app.post('/api/update-sensor', (req, res) => {
    const { temperature, humidity } = req.body;
    console.log("Data diterima:", temperature, humidity);

    const sql = 'INSERT INTO sensor_data (temperature, humidity) VALUES (?, ?)';
    db.query(sql, [temperature, humidity], (err, result) => {
        if (err) {
            console.error('Gagal simpan:', err);
            return res.status(500).send(err);
        }
        res.status(200).json({ message: 'Data berhasil masuk ke MySQL!' });
    });
});

// Rute untuk mengambil data sensor terbaru
app.get('/api/sensor-now', (req, res) => {
    const sql = 'SELECT * FROM sensor_data ORDER BY id DESC LIMIT 1';
    db.query(sql, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).send(err);
        }
        if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ message: "Data tidak ditemukan" });
        }
    });
});

// Tambahkan rute ini di server.js 

app.get('/api/sensor-history', (req, res) => {
    // Mengambil 10 data terakhir untuk grafik
    const sql = 'SELECT * FROM sensor_data ORDER BY id DESC LIMIT 10';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results.reverse()); // Reverse agar data lama di kiri, baru di kanan
    });
});

// ====================================================================
// === ENDPOINT LOG AKTIVITAS POMPA ====================================
// ====================================================================

// POST: Catat aktivitas pompa ke database
app.post('/api/log-pompa', (req, res) => {
    const { device_id, device_name, status, triggered_by } = req.body;
    if (!device_id || !status) {
        return res.status(400).json({ success: false, message: 'device_id dan status wajib diisi.' });
    }
    const validStatus = ['ON', 'OFF'];
    if (!validStatus.includes(status.toUpperCase())) {
        return res.status(400).json({ success: false, message: 'Status harus ON atau OFF.' });
    }
    const sql = 'INSERT INTO pump_log (device_id, device_name, status, triggered_by) VALUES (?, ?, ?, ?)';
    db.query(sql, [device_id, device_name || device_id, status.toUpperCase(), triggered_by || 'manual'], (err, result) => {
        if (err) {
            console.error('[PumpLog] Gagal menyimpan log pompa:', err);
            return res.status(500).json({ success: false, message: 'Gagal menyimpan log.' });
        }
        console.log(`[PumpLog] ${device_name || device_id} -> ${status.toUpperCase()} (${triggered_by || 'manual'})`);
        res.json({ success: true, message: 'Log pompa berhasil disimpan.', id: result.insertId });
    });
});

// GET: Ambil riwayat log pompa (opsional filter by device_id)
app.get('/api/log-pompa', (req, res) => {
    const { device_id, limit = 100 } = req.query;
    let sql, params;
    if (device_id) {
        sql = 'SELECT * FROM pump_log WHERE device_id = ? ORDER BY logged_at DESC LIMIT ?';
        params = [device_id, parseInt(limit)];
    } else {
        sql = 'SELECT * FROM pump_log ORDER BY logged_at DESC LIMIT ?';
        params = [parseInt(limit)];
    }
    db.query(sql, params, (err, results) => {
        if (err) {
            console.error('[PumpLog] Gagal mengambil log pompa:', err);
            return res.status(500).json({ success: false, message: 'Gagal mengambil log.' });
        }
        res.json({ success: true, logs: results });
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Backend server GrowMatic berjalan di http://localhost:${PORT}`);
});
