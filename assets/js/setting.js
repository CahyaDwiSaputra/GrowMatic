const WIFI_CONFIG_URL = "/api/set-wifi-global";

const USER_ROLE = localStorage.getItem("userRole") || 'pengguna';

/**
 * --- PERUBAHAN: Fungsi Pengecekan Peran ---
 * @returns {boolean} True jika pengguna memiliki peran yang dibatasi.
 */
const isRestrictedUser = () => USER_ROLE === 'pengguna'; // Ganti 'pengguna' jika nama role Anda berbeda

// Elemen-elemen DOM
const ssidInput = document.getElementById("wifi-ssid-input");
const passwordInput = document.getElementById("wifi-password");
const wifiForm = document.getElementById("wifiForm");
const togglePasswordBtn = document.getElementById("toggle-password");
const submitWifiBtn = document.getElementById("submit-wifi-btn");

// ... (Fungsi showToast tidak perlu diubah) ...
function showToast(message, isError = false) {
    const toastContainer = document.querySelector('.toast-container') || document.createElement('div');
    if (!document.querySelector('.toast-container')) {
        toastContainer.className = 'toast-container';
        document.body.appendChild(toastContainer);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${isError ? 'warning' : ''}`;
    toast.innerText = message;
    toastContainer.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentElement) toast.parentElement.removeChild(toast);
        }, 500);
    }, 5000);
}


/**
 * Mengirim kredensial WiFi baru ke backend server.
 */
async function setWifiViaCloud(e) {
    e.preventDefault();

    const ssid = ssidInput.value.trim();
    const password = passwordInput.value;

    if (!ssid) {
        showToast("Nama WiFi (SSID) tidak boleh kosong.", true);
        return;
    }

    const customConfirm = (message, onConfirm) => {
        const modal = document.createElement("div");
        modal.style.cssText = `
          position: fixed; top: 0; left: 0; width: 100%; height: 100%;
          background: rgba(0,0,0,0.6); display: flex; justify-content: center;
          align-items: center; z-index: 10000; padding: 15px;
        `;
        const modalContent = document.createElement("div");
        modalContent.style.cssText = `
          background: white; padding: 25px; border-radius: 8px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.25); text-align: center; max-width: 450px;
          color: #333;
        `;
        modalContent.innerHTML = `
          <p style="margin-bottom: 20px; font-size: 16px; line-height: 1.5;">${message.replace(/\n/g, "<br>")}</p>
          <button id="confirm-ok" style="background: #007bff; color: white; border: none; padding: 12px 25px; border-radius: 5px; cursor: pointer; margin-right: 10px; font-size: 16px;">Lanjutkan</button>
          <button id="confirm-cancel" style="background: #ccc; color: black; border: none; padding: 12px 25px; border-radius: 5px; cursor: pointer; font-size: 16px;">Batal</button>
        `;
        modal.appendChild(modalContent);
        document.body.appendChild(modal);

        document.getElementById("confirm-ok").onclick = () => {
            document.body.removeChild(modal);
            onConfirm();
        };
        document.getElementById("confirm-cancel").onclick = () => {
            document.body.removeChild(modal);
        };
    };

    const confirmationMessage =
        `Anda akan mengirim konfigurasi WiFi baru untuk <strong>SEMUA</strong> perangkat GrowMatic (1-4) ke jaringan:\n<strong>"${ssid}"</strong>\n\n` +
        `Perangkat akan restart untuk menerapkan perubahan. Pastikan kredensial yang Anda masukkan sudah benar.\n\nLanjutkan?`;

    customConfirm(confirmationMessage, async () => {
        submitWifiBtn.disabled = true;
        submitWifiBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim Perintah...';

        try {
            const response = await axios.post(WIFI_CONFIG_URL, {
                ssid,
                password
            }, {
                timeout: 25000
            });
            if (response.data.success) {
                showToast("Perintah berhasil dikirim! Perangkat akan segera restart.", false);
                wifiForm.reset();
            } else {
                throw new Error(response.data.message || 'Terjadi kesalahan di server.');
            }
        } catch (error) {
            console.error('Gagal mengirim konfigurasi WiFi:', error);
            const errorMessage = error.response ? (error.response.data.message || 'Gagal terhubung ke server.') : 'Tidak dapat menghubungi server. Periksa koneksi Anda.';
            showToast(`Error: ${errorMessage}`, true);
        } finally {
            submitWifiBtn.disabled = false;
            submitWifiBtn.innerHTML = '<i class="fas fa-save"></i> Kirim Konfigurasi ke Semua Perangkat';
        }
    });
}

// Menambahkan Event Listeners saat dokumen dimuat
document.addEventListener("DOMContentLoaded", () => {
    // --- PERUBAHAN: Terapkan pembatasan berdasarkan peran pengguna ---
    if (isRestrictedUser()) {
        // 1. Nonaktifkan semua elemen form
        ssidInput.disabled = true;
        passwordInput.disabled = true;
        submitWifiBtn.disabled = true;
        if (togglePasswordBtn) togglePasswordBtn.disabled = true;

        // 2. Tambahkan overlay untuk memberitahu pengguna
        // Asumsi form Anda berada di dalam sebuah elemen .card atau sejenisnya
        const formContainer = wifiForm.parentElement;
        if (formContainer) {
            formContainer.style.position = 'relative'; // Diperlukan untuk overlay
            const lockOverlay = document.createElement('div');
            lockOverlay.style.cssText = `
                position: absolute;
                top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(240, 240, 240, 0.85);
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                text-align: center;
                z-index: 10;
                border-radius: inherit;
                backdrop-filter: blur(2px);
                padding: 20px;
                color: #555;
            `;
            lockOverlay.innerHTML = `
                <i class="fas fa-lock" style="font-size: 2rem; margin-bottom: 1rem;"></i>
                <p style="font-weight: bold; font-size: 1.1rem;">Akses Ditolak</p>
                <p>Anda tidak memiliki izin untuk mengubah pengaturan WiFi.</p>
            `;
            formContainer.appendChild(lockOverlay);
        }
        
        // 3. Hentikan eksekusi lebih lanjut untuk pengguna ini
        return;
    }

    // Kode di bawah ini hanya akan berjalan jika pengguna BUKAN 'pengguna'
    if (wifiForm) {
        wifiForm.addEventListener("submit", setWifiViaCloud);
    }

    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener("click", () => {
            const isPassword = passwordInput.getAttribute("type") === "password";
            passwordInput.setAttribute("type", isPassword ? "text" : "password");
            togglePasswordBtn.querySelector("i").classList.toggle("fa-eye");
            togglePasswordBtn.querySelector("i").classList.toggle("fa-eye-slash");
        });
    }
});