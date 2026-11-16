/* ==========================================================================
   CHILLFLIX - BƯỚC 3: XÁC NHẬN & THANH TOÁN (FULL CODE ĐÃ LỌC SẠCH)
   ========================================================================== */
import { storage } from '../utils/storage.js';
import { formatMoney } from '../utils/formatters.js';
import { showToast } from '../utils/toast.js';
import { API } from '../apiClient.js';

let bookingData = null;
try {
    const saved = sessionStorage.getItem("chillflixBooking");
    if (saved) bookingData = JSON.parse(saved);
} catch (e) {}

// Tự động bảo vệ: nếu vào thẳng bước này mà chưa chọn từ bước 1 thì nạp mẫu chuẩn
if (!bookingData || !bookingData.date) {
    bookingData = {
        movieId: 693134,
        movieTitle: "Dune: Hành Tinh Cát 2",
        posterPath: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
        date: new Date().toISOString().split('T')[0],
        roomType: "couple_a",
        roomName: "Nest Couple A",
        startTime: "18:30",
        duration: 2.0,
        roomTotal: 240000,
        foods: [],
        foodTotal: 0,
        grandTotal: 240000
    };
    sessionStorage.setItem("chillflixBooking", JSON.stringify(bookingData));
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

const roomTotal = Number(bookingData.roomTotal) || 240000;
const foods = Array.isArray(bookingData.foods) ? bookingData.foods : [];
const foodTotal = foods.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
const originalTotal = roomTotal + foodTotal;

let voucherDiscount = 0;
let appliedVoucher = "";

// 1. VẼ THÔNG TIN TÓM TẮT & MÃ VIETQR
function renderBooking() {
    const tempCode = bookingData.ticketCode || "CF" + Date.now().toString().slice(-6);
    bookingData.ticketCode = tempCode;
    setText("summaryBookingCode", "#" + tempCode);

    setText("paymentMovie", bookingData.movieTitle || "Phim chiếu rạp");
    setText("paymentDate", bookingData.date || "--");
    setText("paymentRoom", bookingData.roomName || "Nest Couple A");
    setText("paymentTime", `${bookingData.startTime} (${bookingData.duration}h)`);
    setText("paymentDuration", `${bookingData.duration} giờ xem`);

    setText("paymentRoomTotal", formatMoney(roomTotal));
    setText("paymentFoodTotal", formatMoney(foodTotal));
    setText("paymentFoodCount", `${foods.reduce((sum, i) => sum + (i.quantity || 0), 0)} món`);

    // Tự động điền thông tin tài khoản đang đăng nhập (Dùng storage.getUser sạch sẽ)
    const u = storage.getUser();
    if (u) {
        const nameInput = document.getElementById("customerName");
        const phoneInput = document.getElementById("customerPhone");
        const emailInput = document.getElementById("customerEmail");

        if (nameInput && !nameInput.value) nameInput.value = u.fullName || "Trần Văn An";
        if (phoneInput && !phoneInput.value) phoneInput.value = u.phone || "0912345678";
        if (emailInput && !emailInput.value) emailInput.value = u.email || "khachhang@chillflix.vn";
    }

    renderFoodList();
    updateTotal();
    updatePaymentQrDisplay();
}

function renderFoodList() {
    const container = document.getElementById("paymentFoodList");
    if (!container) return;
    container.innerHTML = "";

    if (foods.length === 0) {
        container.innerHTML = `<p class="payment-note" style="margin: 4px 0;">Không gọi đồ ăn trước.</p>`;
        return;
    }

    foods.forEach(item => {
        const row = document.createElement("div");
        row.className = "payment-food-item";
        row.innerHTML = `<span>🍿 ${item.name} × ${item.quantity}</span><strong>${formatMoney(item.price * item.quantity)}</strong>`;
        container.appendChild(row);
    });
}

function updateTotal() {
    const finalTotal = Math.max(0, originalTotal - voucherDiscount);
    setText("paymentDiscount", `-${formatMoney(voucherDiscount)}`);
    setText("paymentGrandTotal", formatMoney(finalTotal));
    setText("rewardPoints", `+${Math.floor(finalTotal / 10000)} điểm`);
    return finalTotal;
}

function updatePaymentQrDisplay() {
    const finalAmount = updateTotal();
    const qrImg = document.getElementById("dynamicPaymentQrImg");
    const amountEl = document.getElementById("qrPaymentAmount");
    const contentEl = document.getElementById("qrTransferContent");
    const orderCode = (bookingData.ticketCode || "CF692953").replace(/[^a-zA-Z0-9]/g, "");

    if (amountEl) amountEl.textContent = formatMoney(finalAmount);
    if (contentEl) contentEl.textContent = orderCode;

    if (qrImg) {
        const qrAmount = Math.max(10000, finalAmount);
        qrImg.src = `https://img.vietqr.io/image/MB-0988234567-compact2.png?amount=${qrAmount}&addInfo=${encodeURIComponent(orderCode)}&accountName=CHILLFLIX%20CINEMA%20LOUNGE`;
        qrImg.onerror = () => {
            qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=170x170&data=VIETQR|MB|0988234567|${qrAmount}|${orderCode}`;
        };
    }
}

// 2. VOUCHER (ĐÃ THAY ALERT SANG SHOWTOAST)
function initVoucherEvents() {
    const voucherInput = document.getElementById("voucherCode");
    const applyBtn = document.getElementById("applyVoucher");
    const tagBox = document.getElementById("appliedVoucherTag");
    const removeBtn = document.getElementById("removeVoucherBtn");
    const discountRow = document.getElementById("discountSummaryRow");
    const voucherMsg = document.getElementById("voucherMessage");

    applyBtn?.addEventListener("click", async () => {
        const code = (voucherInput.value || "").trim().toUpperCase();
        if (!code) return showToast("Vui lòng nhập mã voucher!", "warning");

        applyBtn.disabled = true;
        applyBtn.textContent = "Kiểm tra...";

        try {
            const res = await API.validatePromoOnline({
                code: code,
                roomTotal: roomTotal,
                finalTotal: originalTotal
            });

            if (res && res.valid) {
                voucherDiscount = res.data.discountAmount;
                appliedVoucher = res.data.code;

                if (tagBox) {
                    tagBox.style.display = "flex";
                    setText("appliedCodeText", appliedVoucher);
                    setText("appliedDiscountAmount", formatMoney(voucherDiscount));
                }
                if (discountRow) {
                    discountRow.style.display = "flex";
                    setText("discountCodeName", appliedVoucher);
                }
                if (voucherMsg) {
                    voucherMsg.textContent = `✓ Đã áp dụng mã ${appliedVoucher} thành công!`;
                    voucherMsg.style.color = "var(--success)";
                }

                voucherInput.disabled = true;
                updatePaymentQrDisplay();
                showToast(`Áp dụng mã [${appliedVoucher}] giảm ${formatMoney(voucherDiscount)}!`, "success");
            }
        } catch (err) {
            showToast(err.message || "Mã giảm giá không hợp lệ hoặc đã hết hạn!", "error");
            applyBtn.disabled = false;
            applyBtn.textContent = "Áp dụng";
        }
    });

    removeBtn?.addEventListener("click", () => {
        voucherDiscount = 0;
        appliedVoucher = "";
        voucherInput.disabled = false;
        applyBtn.disabled = false;
        voucherInput.value = "";
        if (tagBox) tagBox.style.display = "none";
        if (discountRow) discountRow.style.display = "none";
        updateTotal();
        updatePaymentQrDisplay();
        showToast("Đã hủy bỏ mã voucher.", "info");
    });
}

function startHoldCountdown() {
    const timerDisplay = document.getElementById("holdCountdownText");
    if (!timerDisplay) return;
    let timeLeft = 10 * 60;
    const timer = setInterval(() => {
        const mins = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        if (timeLeft <= 0) {
            clearInterval(timer);
            showToast("⏰ Hết thời gian giữ chỗ! Phòng đã được giải phóng.", "error");
            setTimeout(() => window.location.href = "booking.html", 1500);
        }
        timeLeft--;
    }, 1000);
}

// 3. XÁC NHẬN THANH TOÁN (DÙNG STORAGE & SHOWTOAST)
function initPaymentSubmit() {
    const form = document.getElementById("paymentForm");
    const submitBtn = document.getElementById("confirmPayment");

    submitBtn?.addEventListener("click", async (e) => {
        e.preventDefault();

        const name = document.getElementById("customerName")?.value.trim();
        const phone = document.getElementById("customerPhone")?.value.trim();
        const email = document.getElementById("customerEmail")?.value.trim();
        const roomNote = document.getElementById("customerRoomNote")?.value.trim() || "";

        if (!name || !phone || !email) {
            showToast("Vui lòng điền đầy đủ Họ tên, Số điện thoại và Email!", "warning");
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "⏳ Đang tạo vé trên hệ thống...";

        try {
            const loggedUser = storage.getUser();
            const finalAmount = updateTotal();
            const bookingPayload = {
                userId: loggedUser?.id || loggedUser?._id || null,
                roomId: bookingData.roomType || "couple_a",
                roomName: bookingData.roomName || "Nest Couple A",
                date: bookingData.date,
                startTime: bookingData.startTime || "18:30",
                duration: bookingData.duration || 2.0,
                tmdbMovieId: bookingData.movieId || bookingData.tmdbId || 693134,
                movieTitle: bookingData.movieTitle || "Phim chiếu rạp",
                posterPath: bookingData.posterPath || "",
                customer: { name, phone, email, roomNote },
                foods: foods,
                roomTotal: roomTotal,
                foodTotal: foodTotal,
                voucherCode: appliedVoucher,
                voucherDiscount: voucherDiscount,
                finalTotal: finalAmount
            };

            const res = await API.createBooking(bookingPayload);
            const saved = res.data;

            // Xóa voucher đã dùng khỏi tài khoản qua storage
            if (appliedVoucher && loggedUser) {
                loggedUser.claimedVouchers = (loggedUser.claimedVouchers || []).filter(c => c !== appliedVoucher);
                if (!loggedUser.usedVouchers.includes(appliedVoucher)) {
                    loggedUser.usedVouchers.push(appliedVoucher);
                }
                storage.setUser(loggedUser);
            }

            sessionStorage.setItem("chillflixBooking", JSON.stringify(saved));
            showToast("🎉 Đặt phòng thành công! Đang chuyển đến vé điện tử...", "success");
            setTimeout(() => {
                window.location.href = `booking-success.html?code=${saved.bookingCode}`;
            }, 800);

        } catch (err) {
            showToast(err.message || "Lỗi tạo đơn đặt phòng!", "error");
            submitBtn.disabled = false;
            submitBtn.textContent = "Xác Nhận & Nhận Vé ➔";
        }
    });

    form?.addEventListener("submit", (e) => e.preventDefault());
}

document.addEventListener("DOMContentLoaded", () => {
    renderBooking();
    startHoldCountdown();
    initVoucherEvents();
    initPaymentSubmit();
});