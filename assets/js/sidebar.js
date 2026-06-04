const sidebar = document.getElementById("sidebar");
const openBtn = document.querySelector(".menu-btn");
const closeBtn = document.getElementById("close-sidebar");

openBtn.addEventListener("click", () => {
  sidebar.style.transform = "translateX(0)";
});

closeBtn.addEventListener("click", () => {
  sidebar.style.transform = "translateX(-100%)";
});

document.querySelectorAll(".submenu-toggle").forEach((toggle) => {
  toggle.addEventListener("click", function (e) {
    e.preventDefault();
    this.classList.toggle("active");
    const submenu = this.nextElementSibling;
    submenu.classList.toggle("active");
  });
});

// Tambahkan di assets/js/sidebar.js
document.querySelectorAll('.logout-item a').forEach((el) => {
  el.addEventListener('click', function(e) {
    e.preventDefault();
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    localStorage.removeItem("userName");
    localStorage.removeItem("serialNumber");
    localStorage.removeItem("serialNumber2");
    window.location.href = "index.html";
  });
});

// Dynamic Sidebar Dashboards
document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById("dynamic-dashboards");
    if (!container) return;

    const role = localStorage.getItem("userRole");
    if (role === "admin") {
        container.innerHTML = `
            <li>
              <a href="dashboardadmin.html" class="active" style="background: #e2e8f0; border-radius: 12px; font-weight: 600;">
                <i class="fas fa-tachometer-alt"></i>
                <span>Admin Dashboard</span>
              </a>
            </li>
        `;
        return;
    }

    const sn1 = localStorage.getItem("serialNumber");
    const sn2 = localStorage.getItem("serialNumber2");

    let items = [];
    const hrefMapping = {
        "grow-matic": "dashboard.html",
        "grow_matic": "dashboard.html",
        "grow_matic2": "dashboard2.html",
        "grow_matic_2": "dashboard2.html",
        "grow_matic3": "dashboard3.html",
        "grow_matic_3": "dashboard3.html",
        "grow_matic4": "dashboard4.html",
        "grow_matic_4": "dashboard4.html"
    };

    if (sn1 && hrefMapping[sn1]) items.push({ href: hrefMapping[sn1], name: "Dashboard Alat 1" });
    if (sn2 && hrefMapping[sn2] && sn2 !== "null") items.push({ href: hrefMapping[sn2], name: "Dashboard Alat 2" });

    if (items.length === 1) {
        container.innerHTML = `
            <li>
              <a href="${items[0].href}" class="active" style="background: #e2e8f0; border-radius: 12px; font-weight: 600;">
                <i class="fas fa-tachometer-alt"></i>
                <span>${items[0].name}</span>
              </a>
            </li>
        `;
    } else if (items.length > 1) {
        let submenuHtml = items.map(item => `<li><a href="${item.href}"><i class="fas fa-circle-notch"></i> ${item.name}</a></li>`).join('');
        container.innerHTML = `
            <li class="has-submenu">
              <a href="#" class="submenu-toggle">
                <i class="fas fa-tachometer-alt"></i>
                <span>Dashboards Saya</span>
                <i class="fas fa-chevron-down dropdown-icon"></i>
              </a>
              <ul class="submenu">
                  ${submenuHtml}
              </ul>
            </li>
        `;
        
        // Re-attach toggle listener for new dynamic content
        const newToggle = container.querySelector('.submenu-toggle');
        if (newToggle) {
            newToggle.addEventListener("click", function (e) {
                e.preventDefault();
                this.classList.toggle("active");
                const submenu = this.nextElementSibling;
                submenu.classList.toggle("active");
            });
        }
    } else {
        container.innerHTML = `
            <li>
              <a href="#">
                <i class="fas fa-tachometer-alt"></i>
                <span>Tidak ada Alat</span>
              </a>
            </li>
        `;
    }
});