/* ==========================================================================
   CHILLFLIX ADMIN - ROOMS CONTROLLER (ĐỒNG BỘ 20 PHÒNG VÀO MONGODB 100%)
   ========================================================================== */
import { API } from '../../apiClient.js';
import { formatMoney } from '../../utils/formatters.js';
import { showToast } from '../../utils/toast.js';

// Cấu hình hiển thị 4 nhóm phân khúc phòng
const CATEGORIES_INFO = {
    couple_a: {
        name: "Phòng Couple A - Tiêu Chuẩn Velvet",
        category: "couple",
        capacity: "👥 1 - 2 người lớn · Tầng 2 · 18m²",
        pricePerHour: 120000,
        audio: "Dolby Atmos 7.1",
        description: "Sofa bed nhung đỏ rượu vang, màn Laser 4K siêu nét, chuông gọi phục vụ",
        tags: ["Laser 150\"", "Dolby Atmos", "Sofa Bed Velvet", "Daikin 24°C", "Chuông F&B"]
    },
    couple_b: {
        name: "Phòng Couple B - Phong Cách Scandinavia",
        category: "couple",
        capacity: "👥 1 - 2 người lớn · Tầng 2 · 16m²",
        pricePerHour: 120000,
        audio: "Harman Kardon",
        description: "Gỗ sồi tối giản ấm cúng, sofa da bò ngả lưng êm ái, tủ snack mini",
        tags: ["Laser 120\"", "Harman Kardon", "Sofa Da Bò", "Minibar Snack"]
    },
    group4: {
        name: "Phòng Nhóm 4 - Apollo Lounge",
        category: "group",
        capacity: "👥 Nhóm 3 - 6 người · Tầng 3 · 25m²",
        pricePerHour: 180000,
        audio: "Dolby 7.1",
        description: "Sofa bọc da rộng rãi cho nhóm, trang bị máy chơi game PS5 và màn 180 inch",
        tags: ["Laser 180\"", "Dolby 7.1", "Ghế Da VIP", "Máy PS5", "Bàn tiệc F&B"]
    },
    vip: {
        name: "Phòng Laser 4K Family Suite (VIP)",
        category: "vip",
        capacity: "👥 VIP Suite 8 - 12 người · Tầng 4 · Penthouse",
        pricePerHour: 350000,
        audio: "Dolby 9.2 + Trần Sao",
        description: "Phòng chiếu gia đình thượng hạng, trần sao fiber optic, quầy minibar snack có sẵn",
        tags: ["Laser 220\" Cong", "Dolby 9.2", "Bàn Tiệc Riêng", "Tủ Minibar", "Trần Sao"]
    }
};

let allPhysicalRooms = [];
let allBookingsList = [];
let currentFilterType = "all";

document.addEventListener("DOMContentLoaded", async () => {
    startAdminClock();
    await loadDataFromDatabase();
    setupFilterRooms();
    setupScheduleDrawer();
});

// 1. TẢI DỮ LIỆU THỰC TẾ TỪ MONGODB
async function loadDataFromDatabase() {
    try {
        const [roomsRes, bookingsRes] = await Promise.all([
            API.getRooms(),
            API.getAdminBookings()
        ]);
        allPhysicalRooms = roomsRes.data || [];
        allBookingsList = bookingsRes.data || [];
    } catch (e) {
        console.warn("Lỗi tải từ database:", e.message);
    }

    const badge = document.getElementById("roomsSidebarBadge");
    if (badge) badge.textContent = allBookingsList.length;

    renderRoomsGrid();
}

// 2. VẼ 4 KHỐI PHÒNG KÈM DANH SÁCH 20 PHÒNG CON
function renderRoomsGrid() {
    const grid = document.getElementById("adminRoomsDynamicGrid");
    if (!grid) return;
    grid.replaceChildren();

    const now = new Date();
    const todayIso = now.toISOString().split('T')[0];
    const currentMins = now.getHours() * 60 + now.getMinutes();

    // CHỈ TÍNH CÁC ĐƠN CỦA HÔM NAY (Không bị vướng đơn từ tuần trước)
    const todayBookings = allBookingsList.filter(b => b.date === todayIso && b.status !== "cancelled");

    let totalPhysicalCount = allPhysicalRooms.length || 20;
    let totalActiveCount = allPhysicalRooms.filter(r => r.isActive !== false).length;
    let occupiedRightNowCount = 0;

    const catKeys = ["couple_a", "couple_b", "group4", "vip"];

    catKeys.forEach(catKey => {
        const catConfig = CATEGORIES_INFO[catKey];
        if (currentFilterType !== "all" && catConfig.category !== currentFilterType) return;

        // Lấy danh sách các phòng con cụ thể (6 phòng couple_a, 6 phòng couple_b...)
        const subRooms = allPhysicalRooms.filter(r => 
            r.roomType === catKey || r.roomId?.startsWith(catKey)
        );
        
        // Kiểm tra xem phân khúc có đang mở không (có ít nhất 1 phòng con mở)
        const isCatActive = subRooms.length > 0 ? subRooms.some(r => r.isActive !== false) : true;

        // Tìm các đơn hôm nay của phân khúc này
        const catTodayBookings = todayBookings.filter(b => {
            const rId = (b.roomId || '').toLowerCase();
            return rId.includes(catKey) || (b.roomType === catKey);
        });

        // Kiểm tra xem giờ này có phòng nào đang chiếu không
        const runningNow = catTodayBookings.filter(b => {
            const [sH, sM] = (b.startTime || "00:00").split(":").map(Number);
            const startMins = sH * 60 + sM;
            const endMins = startMins + Math.round((Number(b.duration) || 2) * 60);
            return currentMins >= startMins && currentMins < endMins;
        });

        if (runningNow.length > 0) occupiedRightNowCount += runningNow.length;

        // Trạng thái hiển thị
        let statusBadgeHTML = "";
        let occupyBoxHTML = "";
        let nextBookingHTML = "";

        if (!isCatActive) {
            statusBadgeHTML = `<span class="room-live-badge" style="background: rgba(229, 72, 77, 0.15); color: var(--danger);">⚠️ Đang bảo trì / Tạm tắt</span>`;
            occupyBoxHTML = `
                <div class="current-occupy-box" style="border-color: rgba(229, 72, 77, 0.35);">
                    <div class="occupy-row-top">
                        <span style="color: var(--danger); font-weight: 700;">Đang tạm ngừng đón khách</span>
                        <span>Toàn bộ phân khúc đã tắt</span>
                    </div>
                </div>
            `;
            nextBookingHTML = `<div class="next-booking-note">Đang tắt bán trên trang khách.</div>`;
        } else if (runningNow.length > 0) {
            const currentBooking = runningNow[0];
            statusBadgeHTML = `<span class="room-live-badge occupied">● Đang chiếu (${runningNow.length} phòng có khách)</span>`;
            occupyBoxHTML = `
                <div class="current-occupy-box" style="border-color: rgba(245, 181, 68, 0.35);">
                    <div class="occupy-row-top">
                        <span>⏰ <strong>Suất hiện tại: ${currentBooking.startTime} (${currentBooking.duration}h)</strong></span>
                        <span class="cust-tag">Khách: <strong>${currentBooking.customer?.name || "Khách"}</strong></span>
                    </div>
                    <div class="occupy-row-sub">
                        <span>Phim: <em>${currentBooking.movieTitle}</em></span>
                        <span style="color: var(--success); font-weight: 600;">Phòng: ${currentBooking.roomName || catConfig.name}</span>
                    </div>
                </div>
            `;
            nextBookingHTML = `<div class="next-booking-note">📞 SĐT khách: <strong>${currentBooking.customer?.phone || "--"}</strong> · Mã PIN: <strong style="color: var(--primary);">${currentBooking.smartPin || '8892'}</strong></div>`;
        } else {
            statusBadgeHTML = `<span class="room-live-badge available">● Đang trống</span>`;
            occupyBoxHTML = `
                <div class="current-occupy-box ready-state">
                    <div class="occupy-row-top">
                        <span style="color: var(--success); font-weight: 700;">🟢 Sẵn sàng đón khách (${subRooms.length} phòng con)</span>
                        <span class="uv-tag">✓ Đã khử trùng UV</span>
                    </div>
                    <div class="occupy-row-sub">
                        <span>Hôm nay có ${catTodayBookings.length} suất đặt trước. Giờ hiện tại các phòng đang trống.</span>
                    </div>
                </div>
            `;
            nextBookingHTML = `<div class="next-booking-note">Sẵn sàng nhận khách đặt tại quầy hoặc qua website!</div>`;
        }

        // TẠO GIAO DIỆN DANH SÁCH TỪNG PHÒNG CON CÓ CÔNG TẮC BẬT/TẮT RIÊNG
        const subRoomsListHTML = subRooms.map(r => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; background: var(--surface-2); border-radius: 6px; font-size: 12px; border: 1px solid var(--border);">
                <span>🚪 <strong>${r.name}</strong></span>
                <label class="switch-toggle-label" style="margin: 0;">
                    <input type="checkbox" ${r.isActive !== false ? 'checked' : ''} class="single-room-toggle" data-room-id="${r.roomId}" />
                    <span class="toggle-slider" style="width: 28px; height: 16px;"></span>
                    <span style="font-size: 11px; font-weight: 700; color: ${r.isActive !== false ? 'var(--success)' : 'var(--danger)'};">
                        ${r.isActive !== false ? 'Mở' : 'Tắt'}
                    </span>
                </label>
            </div>
        `).join('');

        const card = document.createElement("div");
        card.className = "room-monitor-card";
        
        // ĐÃ SỬA: ĐƯA subRoomsListHTML VÀO ĐÚNG BÊN TRONG THẺ CARD
        card.innerHTML = `
            <div class="monitor-card-header">
                <div class="r-header-meta">
                    <span>${catConfig.capacity}</span>
                    ${statusBadgeHTML}
                </div>
            </div>

            <div class="monitor-title-price">
                <div>
                    <h3 class="monitor-room-name">${catConfig.name}</h3>
                    <p class="monitor-room-sub">${catConfig.description}</p>
                </div>
                <div class="monitor-price-box">
                    <span class="price-val">${formatMoney(catConfig.pricePerHour)}</span>
                    <small>/ giờ · ${catConfig.audio}</small>
                </div>
            </div>

            ${occupyBoxHTML}
            ${nextBookingHTML}

            <div class="room-hardware-tags">
                ${catConfig.tags.map(t => `<span>${t}</span>`).join('')}
            </div>

            <!-- DANH SÁCH CÁC PHÒNG CON ĐỂ QUẢN LÝ RIÊNG LẺ TỪNG PHÒNG -->
            <div style="margin-top: 10px; border-top: 1px dashed var(--border); padding-top: 10px;">
                <div style="font-size: 11.5px; font-weight: 700; color: var(--primary); margin-bottom: 6px; letter-spacing: 0.5px;">
                    DANH SÁCH ${subRooms.length} PHÒNG VẬT LÝ CON (CÓ THỂ TẮT BẬT TỪNG PHÒNG):
                </div>
                <div style="display: flex; flex-direction: column; gap: 4px; max-height: 140px; overflow-y: auto; padding-right: 4px;">
                    ${subRoomsListHTML}
                </div>
            </div>

            <div class="monitor-card-footer" style="margin-top: 14px;">
                <label class="switch-toggle-label">
                    <input type="checkbox" ${isCatActive ? "checked" : ""} class="room-status-toggle" data-cat="${catKey}" />
                    <span class="toggle-slider"></span>
                    <span class="toggle-text">${isCatActive ? "Đang mở cả nhóm" : "Tắt cả nhóm"}</span>
                </label>

                <div style="display: flex; gap: 8px;">
                    <button type="button" class="btn btn--outline btn-open-schedule" data-cat="${catKey}">
                        📅 Lịch phòng (${catTodayBookings.length})
                    </button>
                </div>
            </div>
        `;

        // Sự kiện gạt công tắc cả nhóm:
        card.querySelector(".room-status-toggle")?.addEventListener("change", async (e) => {
            const willActive = e.target.checked;
            try {
                await API.updateCategoryStatus(catKey, willActive);
                showToast(`Đã ${willActive ? "BẬT" : "TẮT"} toàn bộ phòng [${catConfig.name}] thành công!`, "success");
                subRooms.forEach(r => r.isActive = willActive);
                renderRoomsGrid();
            } catch (err) {
                showToast("Lỗi khi lưu trạng thái: " + err.message, "error");
                e.target.checked = !willActive;
            }
        });

        // Sự kiện gạt công tắc từng phòng con riêng lẻ:
        card.querySelectorAll(".single-room-toggle").forEach(toggle => {
            toggle.addEventListener("change", async (e) => {
                const rId = e.target.dataset.roomId;
                const willActive = e.target.checked;
                try {
                    await API.updateRoomStatus(rId, { isActive: willActive });
                    showToast(`Đã ${willActive ? 'MỞ' : 'TẮT'} phòng [${rId}] thành công!`, "success");
                    await loadDataFromDatabase();
                } catch (err) {
                    showToast("Lỗi: " + err.message, "error");
                    e.target.checked = !willActive;
                }
            });
        });

        // Sự kiện mở Drawer lịch
        card.querySelector(".btn-open-schedule")?.addEventListener("click", () => {
            openRoomScheduleDrawer(catKey, catConfig, catTodayBookings);
        });

        grid.appendChild(card);
    });

    // Cập nhật 4 thẻ KPI trên cùng CHUẨN XÁC THEO THỜI GIAN THỰC
    document.getElementById("statTotalRooms").textContent = `${String(totalActiveCount).padStart(2, '0')} / ${totalPhysicalCount} phòng đang mở`;
    document.getElementById("statOccupiedRooms").textContent = `${String(occupiedRightNowCount).padStart(2, '0')} phòng (${totalPhysicalCount > 0 ? Math.round((occupiedRightNowCount / totalPhysicalCount) * 100) : 0}%)`;
    document.getElementById("statCleaningRooms").textContent = `00 phòng`;
    document.getElementById("statReadyRooms").textContent = `${String(Math.max(0, totalActiveCount - occupiedRightNowCount)).padStart(2, '0')} phòng sẵn sàng`;
}

// 3. DRAWER XEM LỊCH
function openRoomScheduleDrawer(catKey, catConfig, bookings) {
    const drawer = document.getElementById("roomScheduleDrawer");
    const overlay = document.getElementById("roomDrawerOverlay");
    const titleEl = document.getElementById("scheduleDrawerRoomTitle");
    const listContainer = document.getElementById("drawerWeekSlotsList");

    if (titleEl) titleEl.textContent = catConfig.name;

    const totalMoney = bookings.reduce((sum, b) => sum + (Number(b.finalTotal || b.grandTotal) || 0), 0);
    document.getElementById("weekTotalSlots").textContent = `${bookings.length} suất hôm nay`;
    document.getElementById("weekRevenueDisplay").textContent = formatMoney(totalMoney);

    if (bookings.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align: center; padding: 48px 20px; border: 1px dashed var(--border); border-radius: var(--radius-md);">
                <div style="font-size: 36px; margin-bottom: 10px;">📅</div>
                <h4 style="color: var(--text); margin-bottom: 6px;">Hôm nay chưa có đơn đặt phòng nào</h4>
                <p style="color: var(--text-muted); font-size: 13px; margin: 0;">Loại phòng này đang trống lịch cả ngày hôm nay.</p>
            </div>
        `;
    } else {
        listContainer.innerHTML = bookings.map(b => `
            <div class="day-slot-item">
                <div class="day-slot-head">
                    <strong>📅 Ngày: ${b.date}</strong>
                    <span class="badge badge--info">${b.startTime} (${b.duration}h)</span>
                </div>
                <div class="slot-timeline-bars">
                    <div class="slot-tag-bar active">
                        🚪 <strong>${b.roomName || catConfig.name}</strong> · Phim: <em>${b.movieTitle}</em> · Khách: ${b.customer?.name} (#${b.bookingCode || b.ticketCode})
                    </div>
                </div>
            </div>
        `).join('');
    }

    drawer?.classList.add("open");
    overlay?.classList.add("open");
}

function setupScheduleDrawer() {
    const drawer = document.getElementById("roomScheduleDrawer");
    const overlay = document.getElementById("roomDrawerOverlay");
    const closeBtn = document.getElementById("btnCloseScheduleDrawer");
    const close = () => {
        drawer?.classList.remove("open");
        overlay?.classList.remove("open");
    };
    closeBtn?.addEventListener("click", close);
    overlay?.addEventListener("click", close);
}

function setupFilterRooms() {
    document.getElementById("selectRoomFilter")?.addEventListener("change", (e) => {
        currentFilterType = e.target.value;
        renderRoomsGrid();
    });
}

function startAdminClock() {
    const clockEl = document.getElementById("adminLiveClock");
    const update = () => {
        const now = new Date();
        const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
        if (clockEl) {
            clockEl.textContent = `🕒 ${now.toLocaleTimeString('vi-VN')} · ${days[now.getDay()]}, ${now.toLocaleDateString('vi-VN')}`;
        }
    };
    update();
    setInterval(update, 1000);
}