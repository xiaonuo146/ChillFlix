/* ==========================================================================
   CHILLFLIX ADMIN - ANALYTICS & BIỂU ĐỒ DOANH THU CHUẨN CHART.JS (ĐÃ FIX SẠCH)
   ========================================================================== */
import { API } from '../../apiClient.js';

function formatMoney(amount) {
    return new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(Number(amount) || 0))) + "đ";
}

let timelineChartInstance = null;
let doughnutChartInstance = null;
let roomBarChartInstance = null;
let currentAccountingData = []; // Lưu để xuất file CSV thật

document.addEventListener("DOMContentLoaded", () => {
    initClock();
    setupRangeFilter();
    setupExportCsv();
    loadAnalyticsData("7days");
});

// 🌟 1. TẢI VÀ TÍNH TOÁN DỮ LIỆU BÁO CÁO TỪ BACKEND
async function loadAnalyticsData(rangeType = "7days") {
    let reportData = null;

    try {
        const res = await API.getAdminAnalyticsOnline();
        if (res && res.data) {
            reportData = res.data;
        }
    } catch (e) {
        console.warn("⚠️ Dùng số liệu nội bộ dự phòng:", e.message);
    }

    if (!reportData) return;

    const { kpis, roomStats, topMovies, topFnb, dailyAccounting } = reportData;
    currentAccountingData = dailyAccounting || [];

    // 1. Điền 5 Thẻ KPI
    setText("anlTotalRevenue", formatMoney(kpis.totalRevenue));
    setText("anlTotalBookings", `${kpis.totalOrders} <small>đơn</small>`);
    setText("anlAov", formatMoney(kpis.aov));

    // 2. Vẽ 3 Biểu đồ Chart.js theo số liệu thật
    renderTimelineChart(reportData.timeline); 

    // 3. Render Top 5 Phim & Món
    renderTopRankings(topMovies, topFnb);

    // 4. Render Bảng kê tài chính theo ngày
    renderAccountingTable(dailyAccounting);
}

// 🌟 2. BIỂU ĐỒ 1: XU HƯỚNG DOANH THU THEO THỜI GIAN (ĐÃ BỔ SUNG ĐẦY ĐỦ)
function renderTimelineChart(timelineData) {
    const ctx = document.getElementById("revenueTimelineChart");
    if (!ctx) return;
    if (timelineChartInstance) timelineChartInstance.destroy();

    const labels = timelineData?.labels || ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    const roomRevenueData = timelineData?.roomData || [0, 0, 0, 0, 0, 0, 0];
    const fnbRevenueData = timelineData?.fnbData || [0, 0, 0, 0, 0, 0, 0];

    timelineChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Tiền Giờ Phòng (VNĐ)',
                    data: roomRevenueData,
                    backgroundColor: '#F5B544',
                    borderRadius: 4,
                    stack: 'revenue'
                },
                {
                    label: 'Ẩm Thực F&B (VNĐ)',
                    data: fnbRevenueData,
                    backgroundColor: '#5AA9FF',
                    borderRadius: 4,
                    stack: 'revenue'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${formatMoney(ctx.raw)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#A79DB4', font: { size: 11 } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.08)' },
                    ticks: {
                        color: '#A79DB4',
                        font: { size: 11 },
                        callback: (v) => formatMoney(v)
                    }
                }
            }
        }
    });
}
//  3. BIỂU ĐỒ 2: CƠ CẤU NGUỒN THU DOUGHNUT (PHÒNG VS F&B)
function renderSourceDoughnutChart(roomRev = 0, fnbRev = 0) {
    const ctx = document.getElementById("revenueSourceDoughnutChart");
    if (!ctx) return;
    if (doughnutChartInstance) doughnutChartInstance.destroy();

    const total = roomRev + fnbRev;
    const roomPct = total > 0 ? Math.round((roomRev / total) * 100) : 100;
    const fnbPct = total > 0 ? (100 - roomPct) : 0;

    doughnutChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [`Tiền Phòng (${roomPct}%)`, `F&B (${fnbPct}%)`],
            datasets: [{
                data: total > 0 ? [roomRev, fnbRev] : [1, 0], // Nếu chưa có đơn thì hiện vòng màu phòng
                backgroundColor: ['#F5B544', '#5AA9FF'],
                borderColor: '#181420',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { top: 10, bottom: 10 }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#F3EEF7', font: { size: 12 }, padding: 12, boxWidth: 12 }
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${formatMoney(ctx.raw)}`
                    }
                }
            },
            cutout: '62%'
        }
    });
}
//  4. BIỂU ĐỒ 3: HIỆU SUẤT THEO KHÔNG GIAN PHÒNG (CỘT NGANG)
function renderRoomPerformanceChart(stats = { couple: 0, group4: 0, vip: 0 }) {
    const ctx = document.getElementById("roomPerformanceBarChart");
    if (!ctx) return;
    if (roomBarChartInstance) roomBarChartInstance.destroy();

    roomBarChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Couple A & B (Tầng 2)', 'Nhóm 4 Sao Hỏa (Tầng 3)', 'Laser 4K VIP (Tầng 4)'],
            datasets: [{
                label: 'Doanh thu phòng (VNĐ)',
                data: [stats.couple || 0, stats.group4 || 0, stats.vip || 0],
                backgroundColor: ['#F5B544', '#F0A020', '#3FB950'],
                borderRadius: 4,
                barThickness: 20 // Cố định độ dày thanh bar vừa vặn, không bị bè ra
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => ` Doanh thu: ${formatMoney(ctx.raw)}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: {
                        color: '#A79DB4',
                        font: { size: 11 },
                        callback: (v) => formatMoney(v)
                    }
                },
                y: {
                    grid: { display: false },
                    ticks: { color: '#F3EEF7', font: { size: 11.5 } }
                }
            }
        }
    });
}
// 5. BẢNG XẾP HẠNG TOP 5 PHIM & MÓN (DUY NHẤT 1 HÀM)
function renderTopRankings(topMovies = [], topFnb = []) {
    const topMoviesContainer = document.getElementById("topMoviesList");
    const topFnbContainer = document.getElementById("topFnbList");

    if (topMoviesContainer && topMovies.length > 0) {
        topMoviesContainer.innerHTML = topMovies.map((m, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: var(--surface-2); border-radius: var(--radius-sm); border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-weight: 800; color: ${idx === 0 ? 'var(--primary)' : 'var(--text-muted)'}; font-size: 14px;">#${idx + 1}</span>
                    <div>
                        <strong style="font-size: 13.5px; color: var(--text); display: block;">${m.title}</strong>
                        <small style="color: var(--text-muted); font-size: 11.5px;">${m.slots} suất chiếu</small>
                    </div>
                </div>
                <strong style="color: var(--primary); font-size: 13.5px;">${formatMoney(m.revenue)}</strong>
            </div>
        `).join('');
    }

    if (topFnbContainer && topFnb.length > 0) {
        topFnbContainer.innerHTML = topFnb.map((f, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: var(--surface-2); border-radius: var(--radius-sm); border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-weight: 800; color: ${idx === 0 ? 'var(--primary)' : 'var(--text-muted)'}; font-size: 14px;">#${idx + 1}</span>
                    <div>
                        <strong style="font-size: 13.5px; color: var(--text); display: block;">${f.name}</strong>
                        <small style="color: var(--text-muted); font-size: 11.5px;">Đã bán ${f.sold} phần</small>
                    </div>
                </div>
                <strong style="color: var(--info); font-size: 13.5px;">${formatMoney(f.revenue)}</strong>
            </div>
        `).join('');
    }
}

// 🌟 6. BẢNG KÊ ĐỐI SOÁT TÀI CHÍNH THEO NGÀY (DUY NHẤT 1 HÀM)
function renderAccountingTable(rows = []) {
    const tbody = document.getElementById("dailyAccountingTableBody");
    if (!tbody || rows.length === 0) return;

    tbody.innerHTML = rows.map(r => `
        <tr>
            <td><strong>📅 ${r.date}</strong></td>
            <td><span class="badge badge--info">${r.orders} đơn hoàn tất</span></td>
            <td>${formatMoney(r.room)}</td>
            <td>${formatMoney(r.fnb)}</td>
            <td><span style="color: var(--danger); font-size: 12px;">-${formatMoney(r.voucher)}</span></td>
            <td><strong style="color: var(--primary); font-size: 14.5px;">${formatMoney(r.net)}</strong></td>
        </tr>
    `).join('');
}

// BỘ LỌC KHOẢNG THỜI GIAN
function setupRangeFilter() {
    const chips = document.querySelectorAll("#analyticsRangeChips .tab-filter-chip");
    chips.forEach(chip => {
        chip.addEventListener("click", () => {
            chips.forEach(c => c.classList.remove("active"));
            chip.classList.add("active");
            loadAnalyticsData(chip.dataset.range);
        });
    });
}

// XUẤT BÁO CÁO CSV TỪ DỮ LIỆU ĐANG XEM
function setupExportCsv() {
    document.getElementById("btnExportAnalyticsCsv")?.addEventListener("click", () => {
        if (!currentAccountingData || currentAccountingData.length === 0) {
            return alert("Chưa có dữ liệu giao dịch để xuất báo cáo!");
        }

        let csv = "\uFEFFNgày Giao Dịch,Số Đơn Hoàn Tất,Doanh Thu Phòng,Doanh Thu F&B,Giảm Giá Voucher,Thực Thu\n";
        currentAccountingData.forEach(r => {
            csv += `"${r.date}",${r.orders},${r.room},${r.fnb},${r.voucher},${r.net}\n`;
        });

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `Bao_Cao_Doanh_Thu_ChillFlix_${Date.now()}.csv`;
        a.click();
    });
}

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

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = val;
}