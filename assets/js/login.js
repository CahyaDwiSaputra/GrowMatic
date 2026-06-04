const API_URL = "/api/admin-login";

document.getElementById("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const loader = document.getElementById("wifi-loader");
    const textElement = loader.querySelector(".text");
    const loaderOverlay = document.getElementById("loaderOverlay");

    if (!username || !password) {
        showToast("Username dan password wajib diisi!");
        return;
    }

    loader.style.display = "flex";
    loaderOverlay.style.display = "block";
    textElement.setAttribute("data-text", "Verifikasi...");

    try {
        const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
        });

        const data = await res.json();

        if (res.ok) {
            // Simpan data login
            localStorage.setItem("isLoggedIn", "true");
            localStorage.setItem("userRole", data.role); // 'admin' atau 'user'
            localStorage.setItem("userId", data.id);
            localStorage.setItem("userName", username);
            if (data.serial_number) {
                localStorage.setItem("serialNumber", data.serial_number);
            }
            if (data.serial_number_2) {
                localStorage.setItem("serialNumber2", data.serial_number_2);
            }

            textElement.setAttribute("data-text", "Sukses! Dialihkan...");

            setTimeout(() => {
                if (data.role === "admin") {
                    window.location.href = "dashboardadmin.html";
                } else {
                    const sn = data.serial_number;
                    if (sn === "grow_matic_2" || sn === "grow_matic2") {
                        window.location.href = "dashboard2.html";
                    } else if (sn === "grow_matic_3" || sn === "grow_matic3") {
                        window.location.href = "dashboard3.html";
                    } else if (sn === "grow_matic_4" || sn === "grow_matic4") {
                        window.location.href = "dashboard4.html";
                    } else {
                        window.location.href = "dashboard.html";
                    }
                }
            }, 2000);
        } else {
            throw new Error(data.message || "Login gagal");
        }
    } catch (err) {
        loader.style.display = "none";
        loaderOverlay.style.display = "none";
        showToast(err.message.includes("fetch") ? "Server tidak aktif!" : err.message);
    }
});

function showToast(message) {
    const toast = document.createElement("div");
    toast.classList.add("toast");
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add("show"), 100);
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => document.body.removeChild(toast), 300);
    }, 3000);
}

function logout() {
    localStorage.clear();
    window.location.href = "index.html"; 
}