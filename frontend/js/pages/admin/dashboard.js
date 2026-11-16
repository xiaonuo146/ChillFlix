/* ==========================================================================
   CHILLFLIX ADMIN - DASHBOARD 
   ========================================================================== */
import { API } from '../../apiClient.js';
import { formatMoney } from '../../utils/formatters.js';
import { showToast } from '../../utils/toast.js';

const ROOM_CATEGORIES = [
    { id: "couple_a", name: "Couple A (Velvet)", floor: "6 phòng con · Tầng 2" },
    { id: "couple_b", name: "Couple B (Scandi)", floor: "6 phòng con · Tầng 2" },
    { id: "group4",   name: "Nhóm 4 Sao Hỏa", floor: "5 phòng con · Tầng 3" },
    { id: "vip",      name: "VIP Penthouse",  floor: "3 phòng con · Tầng 4" }
];

let allAdminBookings = [];
let currentDrawerBooking = null;

// Ngày đang xem trên Gantt
let viewingDate = new Date();

// 🌟 ĐỊNH NGHĨA HÀM setText 
function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val ?? "--";
}

document.addEventListener("DOMContentLoaded", async () => {
    startAdminClock();
    checkAdminRole();
    setupDateNavigation(); // Kích hoạt nút chuyển ngày xem lịch
    await loadRealBookings();
    initDrawerEvents();

    // Tự động cập nhật trạng thái mỗi 30s
    setInterval(() => {
        calculateKpiStats();
        renderGanttMatrix();
    }, 30000);
});

// 1. THANH CHUYỂN NGÀY XEM LỊCH (HÔM NAY / NGÀY MAI / NGÀY KIA)
function setupDateNavigation() {
    const headerPill = document.querySelector(".date-select-pill");
    if (!headerPill) return;

    headerPill.style.display = "inline-flex";
    headerPill.style.alignItems = "center";
    headerPill.style.gap = "8px";

    headerPill.innerHTML = `
        <button type="button" id="btnPrevDay" style="background:none; border:none; color:var(--text); cursor:pointer; font-size:14px; padding:2px 6px;">◀</button>
        <span>📅 Ngày: <strong id="adminSelectedDateText">Đang tải...</strong></span>
        <button type="button" id="btnNextDay" style="background:none; border:none; color:var(--text); cursor:pointer; font-size:14px; padding:2px 6px;">▶</button>
        <button type="button" id="btnTodayReset" class="btn btn--outline" style="height:26px; padding:0 8px; font-size:11px; margin-left:4px;">Hôm nay</button>
    `;

    document.getElementById("btnPrevDay")?.addEventListener("click", () => {
        viewingDate.setDate(viewingDate.getDate() - 1);
        updateViewingDateUI();
    });

    document.getElementById("btnNextDay")?.addEventListener("click", () => {
        viewingDate.setDate(viewingDate.getDate() + 1);
        updateViewingDateUI();
    });

    document.getElementById("btnTodayReset")?.addEventListener("click", () => {
        viewingDate = new Date();
        updateViewingDateUI();
    });

    updateViewingDateUI();
}

function updateViewingDateUI() {
    const dateTextEl = document.getElementById("adminSelectedDateText");
    const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const dStr = `${days[viewingDate.getDay()]}, ${viewingDate.toLocaleDateString('vi-VN')}`;
    if (dateTextEl) dateTextEl.textContent = dStr;

    calculateKpiStats();
    renderGanttMatrix();
}

function startAdminClock() {
    const clockEl = document.getElementById("adminLiveClock");
    const update = () => {
        const now = new Date();
        const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
        if (clockEl) clockEl.textContent = `🕒 ${now.toLocaleTimeString('vi-VN')} · ${days[now.getDay()]}, ${now.toLocaleDateString('vi-VN')}`;
    };
    update();
    setInterval(update, 1000);
}

// 2. TẢI ĐƠN HÀNG TỪ MONGODB
async function loadRealBookings() {
    try {
        const res = await API.getAdminBookings();
        allAdminBookings = res.data || [];
    } catch (e) {
        allAdminBookings = [];
    }

    const badgeEl = document.getElementById("pendingBookingsBadge");
    if (badgeEl) badgeEl.textContent = allAdminBookings.length;

    calculateKpiStats();
    renderGanttMatrix();
    renderUrgentTasks();
    render7DaysRevenue();
}

// 3. TÍNH TOÁN KPI THEO NGÀY ĐANG XEM
function calculateKpiStats() {
    const selectedIso = viewingDate.toISOString().split('T')[0];

    // Lọc các đơn của ngày đang xem
    const dayOrders = allAdminBookings.filter(b => b.date === selectedIso && b.status !== "cancelled");
    const totalDayRevenue = dayOrders.reduce((sum, b) => sum + (Number(b.finalTotal || b.grandTotal) || 0), 0);

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const isToday = (selectedIso === now.toISOString().split('T')[0]);

    let busyRightNow = 0;
    if (isToday) {
        dayOrders.forEach(b => {
            const [sH, sM] = (b.startTime || "00:00").split(":").map(Number);
            const startMins = sH * 60 + sM;
            const endMins = startMins + Math.round((Number(b.duration) || 2) * 60) + 15;
            if (currentMins >= startMins && currentMins < endMins) busyRightNow++;
        });
    }

    const totalRooms = 20;
    const availableRightNow = Math.max(0, totalRooms - busyRightNow);

    const kpiOrders = document.getElementById("kpiTodayOrders");
    const kpiRev = document.getElementById("kpiTodayRevenue");
    const kpiRooms = document.getElementById("kpiAvailableRooms");

    if (kpiOrders) kpiOrders.innerHTML = `${dayOrders.length} <small>đơn (${isToday ? 'hôm nay' : 'ngày này'})</small>`;
    if (kpiRev) kpiRev.textContent = formatMoney(totalDayRevenue);
    if (kpiRooms) {
        kpiRooms.innerHTML = `${availableRightNow}/${totalRooms} <small>phòng</small>`;
        const descEl = kpiRooms.nextElementSibling;
        if (descEl) descEl.textContent = busyRightNow > 0 ? `Đang có ${busyRightNow} phòng bận chiếu/dọn` : "Tất cả phòng sẵn sàng đón khách";
    }
}

// 4. VẼ LỊCH GANTT THEO ĐÚNG NGÀY ĐANG XEM

function renderGanttMatrix() {
    const tableContainer = document.getElementById("ganttTimelineTable");
    if (!tableContainer) return;
    tableContainer.replaceChildren();

    const headerRow = document.createElement("div");
    headerRow.className = "gantt-hours-header";
    headerRow.innerHTML = `<div>Phân khúc phòng</div>` + Array.from({ length: 15 }, (_, i) => {
        const h = i + 9;
        return `<div>${String(h).padStart(2, '0')}:00</div>`;
    }).join('');
    tableContainer.appendChild(headerRow);

    const selectedIso = viewingDate.toISOString().split('T')[0];
    const now = new Date();
    const todayIso = now.toISOString().split('T')[0];
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const isToday = (selectedIso === todayIso);
    const isPastDay = (selectedIso < todayIso);

    ROOM_CATEGORIES.forEach(cat => {
        const row = document.createElement("div");
        row.className = "gantt-room-row";

        const labelCol = document.createElement("div");
        labelCol.className = "gantt-room-label";
        labelCol.innerHTML = `<strong>${cat.name}</strong><small>${cat.floor}</small>`;
        row.appendChild(labelCol);

        const trackCol = document.createElement("div");
        trackCol.className = "gantt-tracks-container";
        trackCol.style.position = "relative";

        const catBookings = allAdminBookings.filter(b => {
            const rId = (b.roomId || '').toLowerCase();
            return (rId.includes(cat.id) || b.roomType === cat.id) && 
                   b.date === selectedIso && 
                   b.status !== "cancelled";
        });

        catBookings.sort((a, b) => (a.startTime || "00:00").localeCompare(b.startTime || "00:00"));

        const lanes = [];
        catBookings.forEach(booking => {
            const timeStr = booking.startTime || "18:00";
            const [sH, sM] = timeStr.split(":").map(Number);
            const duration = Number(booking.duration) || 2.0;
            const startHour = (sH - 9) + ((sM || 0) / 60);
            const endHour = startHour + duration;
            const cleanUntilHour = endHour + 0.25;

            const startMins = sH * 60 + (sM || 0);
            const endMins = startMins + Math.round(duration * 60);
            const cleanUntilMins = endMins + 15;

            let liveStatusClass = "confirmed";
            let statusText = "Đã đặt";

            if (isPastDay || (isToday && currentMins >= cleanUntilMins)) {
                liveStatusClass = "completed";
                statusText = "Đã xong";
            } else if (isToday && currentMins >= endMins && currentMins < cleanUntilMins) {
                liveStatusClass = "cleaning";
                statusText = "Đang dọn UV";
            } else if (booking.status === "checked_in" || (isToday && currentMins >= startMins && currentMins < endMins)) {
                liveStatusClass = "running";
                statusText = "Đang xem";
            }

            let laneIndex = lanes.findIndex(laneEnd => laneEnd <= startHour);
            if (laneIndex === -1) {
                laneIndex = lanes.length;
                lanes.push(cleanUntilHour);
            } else {
                lanes[laneIndex] = cleanUntilHour;
            }

            const leftPercent = Math.max(0, Math.min(95, (startHour / 15) * 100));
            const widthPercent = Math.min(100 - leftPercent, (duration / 15) * 100);

            const block = document.createElement("div");
            block.className = `gantt-slot-block ${liveStatusClass}`;
            block.style.position = "absolute";
            block.style.left = `${leftPercent}%`;
            block.style.width = `${Math.max(12, widthPercent)}%`;
            block.style.top = `${6 + (laneIndex * 46)}px`;
            block.style.height = "40px";
            block.style.zIndex = "5";
            block.style.cursor = "pointer";

            // Hiển thị TÊN PHIM ở dòng trên và TÊN PHÒNG + TÊN KHÁCH ở dòng dưới
            const movieTitleDisplay = booking.movieTitle || "Phim chiếu rạp";
            const roomNameDisplay = booking.roomName || cat.name;
            const custName = booking.customer?.name || "Khách";

            block.innerHTML = `
                <strong>${timeStr} · ${movieTitleDisplay}</strong>
                <span style="font-size: 10.5px; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${roomNameDisplay} · ${custName} (${statusText})</span>
            `;

            block.addEventListener("click", () => openDrawerWithBooking(booking));
            trackCol.appendChild(block);
        });

        const rowHeight = Math.max(68, lanes.length * 48 + 14);
        row.style.minHeight = `${rowHeight}px`;
        trackCol.style.height = `${rowHeight}px`;

        row.appendChild(trackCol);
        tableContainer.appendChild(row);
    });
}

// 5. CẦN XỬ LÝ NGAY
function renderUrgentTasks() {
    const listContainer = document.getElementById("urgentTasksList");
    const countBadge = document.getElementById("urgentTasksCount");
    if (!listContainer) return;
    listContainer.replaceChildren();

    const pendingOrders = allAdminBookings.filter(b => b.status === "confirmed");

    if (pendingOrders.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align: center; padding: 28px 16px; border: 1px dashed var(--border); border-radius: var(--radius-md);">
                <p style="color: var(--text-muted); font-size: 13px; margin: 0;">✨ Không có đơn nào đang chờ check-in!</p>
            </div>
        `;
        if (countBadge) countBadge.textContent = "0 việc";
        return;
    }

    if (countBadge) countBadge.textContent = `${pendingOrders.length} việc`;

    pendingOrders.forEach(b => {
        const item = document.createElement("div");
        item.className = "task-card-item";
        item.innerHTML = `
            <div class="task-info-left">
                <strong>Khách: ${b.customer?.name || "Khách"} (📅 ${b.date} · ⏰ ${b.startTime} - ${b.duration}h)</strong>
                <span>${b.roomName || "Phòng"} · Phim: ${b.movieTitle} · ${formatMoney(b.finalTotal || b.grandTotal)}</span>
            </div>
            <button type="button" class="btn-task-action checkin">Check-in phòng</button>
        `;

        item.querySelector("button").addEventListener("click", () => openDrawerWithBooking(b));
        listContainer.appendChild(item);
    });
}

//  6. VẼ BIỂU ĐỒ DOANH THU 7 NGÀY 
function render7DaysRevenue() {
    const validOrders = allAdminBookings.filter(b => b.status !== "cancelled");
    const roomMoney = validOrders.reduce((sum, b) => sum + (Number(b.roomTotal) || 0), 0);
    const fnbMoney = validOrders.reduce((sum, b) => sum + (Number(b.foodTotal) || 0), 0);
    const grandTotal = roomMoney + fnbMoney;

    const total7DaysEl = document.getElementById("total7DaysRevenueText");
    if (total7DaysEl) total7DaysEl.textContent = formatMoney(grandTotal);

    const roomPercent = grandTotal > 0 ? Math.round((roomMoney / grandTotal) * 100) : 0;
    const fnbPercent = grandTotal > 0 ? (100 - roomPercent) : 0;

    setText("ratioRoomPercent", `${roomPercent}%`);
    setText("ratioRoomValue", `(${formatMoney(roomMoney)})`);
    setText("ratioFnbPercent", `${fnbPercent}%`);
    setText("ratioFnbValue", `(${formatMoney(fnbMoney)})`);

    const chartContainer = document.getElementById("admin7DaysBarChart");
    if (!chartContainer) return;

    const today = new Date();
    const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    const daysData = [];

    // Quét 7 ngày gần nhất dùng getLocalDateString
    for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const dateStr = getLocalDateString(d); // Chuẩn YYYY-MM-DD giờ VN
        const dayLabel = (i === 0) ? "Nay" : dayNames[d.getDay()];

        const dayRev = validOrders
            .filter(b => b.date === dateStr)
            .reduce((s, b) => s + (Number(b.finalTotal || b.grandTotal) || 0), 0);

        daysData.push({ label: dayLabel, revenue: dayRev, isToday: (i === 0) });
    }

    const maxRev = Math.max(...daysData.map(d => d.revenue), 1000000);

    chartContainer.innerHTML = daysData.map(d => {
        // Chiều cao cột tối thiểu 14px để luôn nhìn thấy cột kể cả ngày 0đ
        const heightPct = Math.max(14, Math.min(100, Math.round((d.revenue / maxRev) * 100)));
        const barColor = d.revenue > 0 ? 'var(--primary)' : 'var(--surface-2)';
        
        return `
            <div class="chart-col">
                <div class="col-bar ${d.isToday ? 'today' : ''}" style="height: ${heightPct}%; background: ${barColor};" title="${d.label}: ${formatMoney(d.revenue)}"></div>
                <span style="${d.isToday ? 'color: var(--primary); font-weight: bold;' : ''}">${d.label}</span>
            </div>
        `;
    }).join('');
}

// 🌟 7. MỞ DRAWER CHI TIẾT (ĐẦY ĐỦ 4 BƯỚC VÀ KHÔNG BAO GIỜ BỊ CHẾT)
function openDrawerWithBooking(booking) {
    currentDrawerBooking = booking;
    const drawer = document.getElementById("adminOrderDrawer");
    const overlay = document.getElementById("adminDrawerOverlay");

    const orderCode = booking.bookingCode || booking.ticketCode || "CP-DEMO";
    const isPaid = booking.paymentStatus === "paid";

    setText("drawerOrderCode", `#${orderCode}`);
    setText("drawerCustName", booking.customer?.name || "Khách xem phim");
    setText("drawerCustPhone", `${booking.customer?.phone || "--"} · Email: ${booking.customer?.email || "--"}`);
    setText("drawerRoomName", booking.roomName || "Phòng riêng");
    setText("drawerShowtime", `${booking.date} lúc ${booking.startTime} (${booking.duration}h)`);
    setText("drawerMovieName", booking.movieTitle || "Phim");
    setText("drawerDoorPin", isPaid ? (booking.smartPin || "8892") : "🔒 Khóa");

    setText("drawerRoomPrice", formatMoney(booking.roomTotal || 0));
    setText("drawerFnbPrice", formatMoney(booking.foodTotal || 0));
    setText("drawerTotalPrice", formatMoney(booking.finalTotal || booking.grandTotal || 0));

    // CẬP NHẬT 4 BƯỚC TIẾN TRÌNH
    const checkinStep = document.getElementById("drwFlowCheckinStep");
    const checkinDot = document.getElementById("drwFlowCheckinDot");
    const checkinTitle = document.getElementById("drwFlowCheckinTitle");
    const checkinStatus = document.getElementById("drwFlowCheckinStatus");
    const checkinBtn = document.getElementById("btnDrawerCheckin");
    const statusBadge = document.getElementById("drawerStatusBadge");

    const now = new Date();
    const todayIso = now.toISOString().split('T')[0];
    const [sH, sM] = (booking.startTime || "00:00").split(":").map(Number);
    const duration = Number(booking.duration) || 2.0;
    const endMins = sH * 60 + sM + Math.round(duration * 60) + 15;
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const isPastDate = booking.date < todayIso;
    const isToday = booking.date === todayIso;
    const isPastToday = isToday && currentMins >= endMins;

    if (booking.status === "cancelled") {
        if (statusBadge) { statusBadge.textContent = "✕ ĐÃ HỦY VÉ"; statusBadge.className = "badge badge--danger"; }
        if (checkinBtn) {
            checkinBtn.textContent = "✕ ĐƠN ĐÃ HỦY";
            checkinBtn.disabled = true;
            checkinBtn.style.background = "rgba(229, 72, 77, 0.15)";
            checkinBtn.style.color = "var(--danger)";
        }
    } else if (isPastDate || isPastToday || booking.status === "completed") {
        if (statusBadge) { statusBadge.textContent = "✓ ĐÃ HOÀN THÀNH"; statusBadge.className = "badge badge--info"; }
        if (checkinStep) checkinStep.className = "flow-step done";
        if (checkinDot) checkinDot.textContent = "✓";
        if (checkinTitle) checkinTitle.textContent = "Suất chiếu đã hoàn thành";
        if (checkinStatus) checkinStatus.textContent = "Khách đã trả phòng & dọn dẹp xong";

        if (checkinBtn) {
            checkinBtn.textContent = "✓ Suất chiếu đã kết thúc (Hoàn thành)";
            checkinBtn.disabled = true;
            checkinBtn.style.background = "var(--surface-2)";
            checkinBtn.style.color = "var(--text-muted)";
            checkinBtn.style.cursor = "not-allowed";
        }
    } else if (booking.status === "checked_in") {
        if (statusBadge) { statusBadge.textContent = "● ĐANG XEM PHIM"; statusBadge.className = "badge badge--success"; }
        if (checkinStep) checkinStep.className = "flow-step done";
        if (checkinDot) checkinDot.textContent = "✓";
        if (checkinTitle) checkinTitle.textContent = "Khách đã nhận phòng thành công";
        if (checkinStatus) checkinStatus.textContent = "Đang xem phim trong phòng chiếu";

        if (checkinBtn) {
            checkinBtn.textContent = "✓ Khách đang ở trong phòng (Đang xem)";
            checkinBtn.disabled = true;
            checkinBtn.style.background = "rgba(63, 185, 80, 0.2)";
            checkinBtn.style.color = "var(--success)";
            checkinBtn.style.cursor = "not-allowed";
        }
    } else {
        if (statusBadge) { statusBadge.textContent = "● ĐÃ XÁC NHẬN"; statusBadge.className = "badge badge--info"; }
        if (checkinStep) checkinStep.className = "flow-step";
        if (checkinDot) checkinDot.textContent = "4";
        if (checkinTitle) checkinTitle.textContent = "Khách check-in nhận phòng";
        if (checkinStatus) checkinStatus.textContent = "Đang chờ khách tới nhận phòng";

        if (checkinBtn) {
            checkinBtn.textContent = "✓ Xác Nhận Nhận Phòng (Check-in Ngay)";
            checkinBtn.disabled = false;
            checkinBtn.style.background = "var(--primary)";
            checkinBtn.style.color = "var(--on-primary)";
            checkinBtn.style.cursor = "pointer";
        }
    }

    // Render danh sách F&B
    const fnbContainer = document.getElementById("drawerFnbList");
    const foods = Array.isArray(booking.foods) ? booking.foods : [];
    if (fnbContainer) {
        if (foods.length > 0) {
            fnbContainer.innerHTML = foods.map(f => `
                <div style="display: flex; justify-content: space-between; font-size: 12.5px; color: var(--text-muted); margin-bottom: 4px;">
                    <span>🍿 ${f.name} × ${f.quantity}</span>
                    <strong style="color: var(--text);">${formatMoney(Number(f.price) * Number(f.quantity))}</strong>
                </div>
            `).join('');
        } else {
            fnbContainer.innerHTML = `<span style="font-size: 12px; color: var(--text-muted);">Không đặt trước đồ ăn.</span>`;
        }
    }

    drawer?.classList.add("open");
    overlay?.classList.add("open");
}

function initDrawerEvents() {
    const overlay = document.getElementById("adminDrawerOverlay");
    const drawer = document.getElementById("adminOrderDrawer");
    const closeBtn = document.getElementById("btnCloseDrawer");
    const checkinBtn = document.getElementById("btnDrawerCheckin");

    const close = () => {
        drawer?.classList.remove("open");
        overlay?.classList.remove("open");
    };

    closeBtn?.addEventListener("click", close);
    overlay?.addEventListener("click", close);

    checkinBtn?.addEventListener("click", async () => {
        if (!currentDrawerBooking) return;
        const code = currentDrawerBooking.bookingCode || currentDrawerBooking.ticketCode;
        try {
            await API.checkinBooking(code);
            showToast(`✅ Đã check-in phòng cho khách [${currentDrawerBooking.customer?.name}]!`, "success");
            close();
            await loadRealBookings();
        } catch (err) {
            showToast("Lỗi check-in: " + err.message, "error");
        }
    });
}

function checkAdminRole() {
    let user = null;
    try {
        user = JSON.parse(localStorage.getItem("chillflix_user"));
    } catch (e) {}

    if (user && user.role === "admin") {
        const nameEl = document.getElementById("adminNameDisplay");
        if (nameEl) nameEl.textContent = user.fullName ? user.fullName.split("(")[0].trim() : "Quản lý rạp";
    }
}
function getLocalDateString(d = new Date()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}