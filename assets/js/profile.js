document.addEventListener('DOMContentLoaded', function () {
    const profileNameEl = document.getElementById('profile-name');
    const profileRoleEl = document.getElementById('profile-role');
    const profileUsernameEl = document.getElementById('profile-username');
    const btnEdit = document.getElementById('btn-edit');

    const modal = document.getElementById('editProfileModal');
    const closeModalBtn = document.getElementById('closeModal');
    const cancelEditBtn = document.getElementById('cancel-edit');
    const editForm = document.getElementById('editProfileForm');
    const editUsernameInput = document.getElementById('edit-username');
    const editPasswordInput = document.getElementById('edit-password');

const userId = localStorage.getItem('userId');
if (!userId) {
    alert('User ID tidak ditemukan. Silakan login kembali.');
    window.location.href = 'index.html';
    return;
}

    async function fetchAndDisplayUser() {
        try {
            const response = await fetch(`/api/user/${userId}`);
            const data = await response.json();

            if (data.success) {
                const user = data.user;
                profileNameEl.textContent = user.username;
                profileRoleEl.textContent = user.role.charAt(0).toUpperCase() + user.role.slice(1); // Misal: "administrator" -> "Administrator"
                profileUsernameEl.textContent = user.username;
                editUsernameInput.value = user.username;
            } else {
                alert('Gagal mengambil data user: ' + data.message);
            }
        } catch (error) {
            console.error('Error fetching user data:', error);
            alert('Terjadi kesalahan pada jaringan.');
        }
    }

    btnEdit.addEventListener('click', function (e) {
        e.preventDefault();
        editPasswordInput.value = '';
        modal.style.display = 'block';
    });

    closeModalBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    cancelEditBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });
    window.addEventListener('click', (event) => {
        if (event.target == modal) {
            modal.style.display = 'none';
        }
    });

    editForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        const newUsername = editUsernameInput.value.trim();
        const newPassword = editPasswordInput.value.trim();

        if (!newUsername || !newPassword) {
            alert('Username dan password baru tidak boleh kosong.');
            return;
        }

        const updatedData = {
            id: userId,
            username: newUsername,
            password: newPassword
        };

        try {
            const response = await fetch('/api/update-profile', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(updatedData),
            });

            const result = await response.json();

            if (result.success) {
                alert(result.message);
                modal.style.display = 'none';
                await fetchAndDisplayUser();
           } else {
                alert('Gagal update profile: ' + result.message);
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            alert('Terjadi kesalahan saat mencoba update profile.');
        }
    });

    fetchAndDisplayUser();
});

document.querySelector(".menu-btn").addEventListener("click", function () {
    document.getElementById("sidebar").style.transform = "translateX(0)";
});
