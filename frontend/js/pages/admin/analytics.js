/* ==========================================================================
   CHILLFLIX ADMIN - ANALYTICS CONTROLLER
   ========================================================================== */
import { API } from '../../apiClient.js';
import { formatMoney } from '../../utils/formatters.js';

let timelineChartInstance = null;
let doughnutChartInstance = null;
let roomBarChartInstance = null;
let currentAccountingData = [];
let currentRange = '7days';

// 1. CHẠY ĐỒNG HỒ NGAY LẬP TỨC (KHÔNG BỊ ĐỨNG Ở CHỮ "ĐANG TẢI...")
function initClock() {
    const clockEl = document.getElementById("adminLiveClock");
    if (!clockEl) return;
    const update = () => {
        const now = new Date();
        clockEl.textContent = `🕒 ${now.toLocaleTimeString('vi-VN')} · ${now.toLocaleDateString('vi-VN')}`;
    };
    update();
    setInterval(update, 1000);
}

// Chạy ngay khi file được nạp
initClock();

document.addEventListener("DOMContentLoaded", () => {
    setupRangeFilter();
    setupExportCsv();
    loadAnalyticsData("7days");
});

// 2. TẢI DỮ LIỆU TỪ BACKEND VÀ VẼ 3 BIỂU ĐỒ
async function loadAnalyticsData(rangeType = "7days") {
    currentRange = rangeType;
    let bookings = [];

    try {
        const res = await API.getAdminBookings();
        bookings = res.data || [];
    } catch (e) {
        console.warn("Lỗi tải đơn:", e.message);
    }

    // Chỉ lấy đơn hợp lệ
    const validBookings = bookings.filter(b => b.status === "confirmed" || b.status === "checked_in" || b.status === "completed");

    // Lọc theo khoảng thời gian: Hôm nay / 7 ngày / 30 ngày
    const daysCount = rangeType === "today" ? 1 : (rangeType === "30days" ? 30 : 7);

    // Lấy mốc ngày gần nhất trong database làm mốc đối soát
    let latestDate = new Date();
    if (validBookings.length > 0) {
        const dates = validBookings.map(b => new Date(b.date)).filter(d => !isNaN(d));
        if (dates.length > 0) latestDate = new Date(Math.max(...dates));
    }

    // Tạo mảng các ngày lọc
    const dateMap = {};
    for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(latestDate);
        d.setDate(d.getDate() - i);
        const iso = d.toISOString().split('T')[0];
        const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
        const dNum = String(d.getDate()).padStart(2, '0');
        const mNum = String(d.getMonth() + 1).padStart(2, '0');
        const label = daysCount === 1 ? `Hôm nay (${dNum}/${mNum})` : `${dayNames[d.getDay()]}, ${dNum}/${mNum}`;

        dateMap[iso] = { date: iso, label, orders: 0, room: 0, fnb: 0, voucher: 0, net: 0 };
    }

    // Đổ dữ liệu đơn vào các ngày
    const filteredBookings = validBookings.filter(b => dateMap[b.date] || daysCount === 30);

    filteredBookings.forEach(b => {
        if (dateMap[b.date]) {
            dateMap[b.date].orders += 1;
            dateMap[b.date].room += (Number(b.roomTotal) || 0);
            dateMap[b.date].fnb += (Number(b.foodTotal) || 0);
            dateMap[b.date].voucher += (Number(b.voucherDiscount) || 0);
            dateMap[b.date].net += (Number(b.finalTotal || b.grandTotal) || 0);
        }
    });

    const totalOrders = filteredBookings.length;
    const totalRoomRevenue = filteredBookings.reduce((sum, b) => sum + (Number(b.roomTotal) || 0), 0);
    const totalFnbRevenue = filteredBookings.reduce((sum, b) => sum + (Number(b.foodTotal) || 0), 0);
    const totalRevenue = filteredBookings.reduce((sum, b) => sum + (Number(b.finalTotal || b.grandTotal) || 0), 0);
    const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    // 1. Điền 5 thẻ KPI
    setText("anlTotalRevenue", formatMoney(totalRevenue));
    setText("anlTotalBookings", `${totalOrders} <small>đơn</small>`);
    setText("anlAov", formatMoney(aov));

    // 2. Thống kê theo loại phòng
    const roomStats = { couple: 0, group4: 0, vip: 0 };
    filteredBookings.forEach(b => {
        const rId = (b.roomId || b.roomType || '').toLowerCase();
        if (rId.includes('couple')) roomStats.couple += (Number(b.roomTotal) || 0);
        else if (rId.includes('group') || rId.includes('sao_hoa')) roomStats.group4 += (Number(b.roomTotal) || 0);
        else if (rId.includes('vip')) roomStats.vip += (Number(b.roomTotal) || 0);
        else roomStats.couple += (Number(b.roomTotal) || 0);
    });

    // 3. Top Phim
    const movieMap = {};
    filteredBookings.forEach(b => {
        const title = b.movieTitle || "Phim rạp";
        if (!movieMap[title]) movieMap[title] = { title, slots: 0, revenue: 0 };
        movieMap[title].slots += 1;
        movieMap[title].revenue += (Number(b.roomTotal) || 0);
    });
    const topMovies = Object.values(movieMap).sort((a, b) => b.slots - a.slots).slice(0, 5);

    // 4. Top F&B
    const foodMap = {};
    filteredBookings.forEach(b => {
        (b.foods || []).forEach(f => {
            const name = f.name || "Món ăn";
            if (!foodMap[name]) foodMap[name] = { name, sold: 0, revenue: 0 };
            foodMap[name].sold += (Number(f.quantity) || 1);
            foodMap[name].revenue += (Number(f.price) || 0) * (Number(f.quantity) || 1);
        });
    });
    const topFnb = Object.values(foodMap).sort((a, b) => b.sold - a.sold).slice(0, 5);

    currentAccountingData = Object.values(dateMap).sort((a, b) => b.date.localeCompare(a.date));

    // 🌟 KÍCH HOẠT CẢ 3 BIỂU ĐỒ (HIỆN RÕ NÉT)
    renderTimelineChart({
        labels: Object.values(dateMap).map(i => i.label),
        roomData: Object.values(dateMap).map(i => i.room),
        fnbData: Object.values(dateMap).map(i => i.fnb)
    });
    renderSourceDoughnutChart(totalRoomRevenue, totalFnbRevenue);
    renderRoomPerformanceChart(roomStats);

    renderTopRankings(topMovies, topFnb);
    renderAccountingTable(currentAccountingData);
}

// 3. BIỂU ĐỒ 1: DOANH THU THEO NGÀY
function renderTimelineChart(timelineData) {
    const ctx = document.getElementById("revenueTimelineChart");
    if (!ctx) return;
    if (timelineChartInstance) timelineChartInstance.destroy();

    timelineChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: timelineData.labels,
            datasets: [
                {
                    label: 'Tiền Phòng (VNĐ)',
                    data: timelineData.roomData,
                    backgroundColor: '#F5B544',
                    borderRadius: 4
                },
                {
                    label: 'Ẩm Thực F&B (VNĐ)',
                    data: timelineData.fnbData,
                    backgroundColor: '#5AA9FF',
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#A79DB4' } },
                y: { grid: { color: 'rgba(255, 255, 255, 0.08)' }, ticks: { color: '#A79DB4', callback: (v) => formatMoney(v) } }
            }
        }
    });
}

// 4. BIỂU ĐỒ 2: TỶ TRỌNG NGUỒN THU (DOUGHNUT)
function renderSourceDoughnutChart(roomRev = 0, fnbRev = 0) {
    const ctx = document.getElementById("revenueSourceDoughnutChart");
    if (!ctx) return;
    if (doughnutChartInstance) doughnutChartInstance.destroy();

    const total = roomRev + fnbRev;
    const roomPct = total > 0 ? Math.round((roomRev / total) * 100) : 70;
    const fnbPct = total > 0 ? (100 - roomPct) : 30;

    doughnutChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [`Tiền Phòng (${roomPct}%)`, `Combo F&B (${fnbPct}%)`],
            datasets: [{
                data: total > 0 ? [roomRev, fnbRev] : [70, 30],
                backgroundColor: ['#F5B544', '#5AA9FF'],
                borderColor: '#181420',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#F3EEF7', font: { size: 12 } } }
            },
            cutout: '65%'
        }
    });
}

// 5. BIỂU ĐỒ 3: HIỆU SUẤT LOẠI PHÒNG (BAR CỘT NGANG)
function renderRoomPerformanceChart(stats = { couple: 0, group4: 0, vip: 0 }) {
    const ctx = document.getElementById("roomPerformanceBarChart");
    if (!ctx) return;
    if (roomBarChartInstance) roomBarChartInstance.destroy();

    roomBarChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Couple A & B (Tầng 2)', 'Nhóm 4 Sao Hỏa (Tầng 3)', 'Laser 4K VIP (Tầng 4)'],
            datasets: [{
                data: [stats.couple, stats.group4, stats.vip],
                backgroundColor: ['#F5B544', '#F0A020', '#3FB950'],
                borderRadius: 4,
                barThickness: 20
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#A79DB4', callback: (v) => formatMoney(v) } },
                y: { grid: { display: false }, ticks: { color: '#F3EEF7' } }
            }
        }
    });
}

function renderTopRankings(topMovies = [], topFnb = []) {
    const mContainer = document.getElementById("topMoviesList");
    const fContainer = document.getElementById("topFnbList");

    if (mContainer) {
        mContainer.innerHTML = topMovies.map((m, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: var(--surface-2); border-radius: 6px; border: 1px solid var(--border);">
                <div>
                    <strong style="color: var(--text);">#${idx + 1} ${m.title}</strong>
                    <small style="color: var(--text-muted); display: block;">${m.slots} suất chiếu</small>
                </div>
                <strong style="color: var(--primary);">${formatMoney(m.revenue)}</strong>
            </div>
        `).join('');
    }

    if (fContainer) {
        fContainer.innerHTML = topFnb.map((f, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: var(--surface-2); border-radius: 6px; border: 1px solid var(--border);">
                <div>
                    <strong style="color: var(--text);">#${idx + 1} ${f.name}</strong>
                    <small style="color: var(--text-muted); display: block;">Đã bán ${f.sold} phần</small>
                </div>
                <strong style="color: var(--info);">${formatMoney(f.revenue)}</strong>
            </div>
        `).join('');
    }
}

function renderAccountingTable(rows = []) {
    const tbody = document.getElementById("dailyAccountingTableBody");
    if (!tbody) return;
    tbody.innerHTML = rows.map(r => `
        <tr>
            <td><strong>📅 ${r.date}</strong></td>
            <td><span class="badge badge--info">${r.orders} đơn</span></td>
            <td>${formatMoney(r.room)}</td>
            <td>${formatMoney(r.fnb)}</td>
            <td><span style="color: var(--danger); font-size: 12px;">-${formatMoney(r.voucher)}</span></td>
            <td><strong style="color: var(--primary); font-size: 14.5px;">${formatMoney(r.net)}</strong></td>
        </tr>
    `).join('');
}

function setupRangeFilter() {
    document.querySelectorAll("#analyticsRangeChips .tab-filter-chip").forEach(chip => {
        chip.addEventListener("click", () => {
            document.querySelectorAll("#analyticsRangeChips .tab-filter-chip").forEach(c => c.classList.remove("active"));
            chip.classList.add("active");
            loadAnalyticsData(chip.dataset.range);
        });
    });
}

function setupExportCsv() {
    document.getElementById("btnExportAnalyticsCsv")?.addEventListener("click", () => {
        if (!currentAccountingData.length) return alert("Chưa có dữ liệu giao dịch!");
        let csv = "\uFEFFNgày,Số Đơn,Tiền Phòng,F&B,Voucher,Thực Thu\n";
        currentAccountingData.forEach(r => {
            csv += `"${r.date}",${r.orders},${r.room},${r.fnb},${r.voucher},${r.net}\n`;
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        a.download = `Bao_Cao_${currentRange}_${Date.now()}.csv`;
        a.click();
    });
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = val;
}