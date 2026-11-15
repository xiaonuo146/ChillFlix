const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');

// Lấy toàn bộ đơn đặt phòng
router.get('/bookings', async (req, res, next) => {
    try {
        const bookings = await Booking.find().sort({ createdAt: -1 });
        res.json({ status: 'success', data: bookings });
    } catch (err) {
        next(err);
    }
});

// Check-in đơn
router.patch('/bookings/:code/checkin', async (req, res, next) => {
    try {
        const booking = await Booking.findOne({ bookingCode: req.params.code });
        if (!booking) return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn' });
        if (booking.status === 'cancelled') {
            return res.status(400).json({
                status: 'error',
                message: ' Đơn đặt phòng này ĐÃ BỊ HỦY! Không thể check-in cho khách vào phòng.'
            });
        }
        if (booking.status === 'expired') {
            return res.status(400).json({
                status: 'error',
                message: ' Đơn này đã quá hạn giữ chỗ 10 phút và đã bị hủy phòng.'
            });
        }

        if (booking.status === 'checked_in') {
            return res.status(400).json({
                status: 'error',
                message: ' Đơn này đã được check-in trước đó rồi.'
            });
        }
        booking.status = 'checked_in';
        await booking.save();
        res.json({ status: 'success', data: booking });
    } catch (err) {
        next(err);
    }
});

// Thống kê nhanh Dashboard
router.get('/dashboard', async (req, res, next) => {
    try {
        const bookings = await Booking.find({ status: { $ne: 'cancelled' } });
        const totalRevenue = bookings.reduce((sum, b) => sum + (b.finalTotal || 0), 0);
        res.json({
            status: 'success',
            data: { totalOrders: bookings.length, totalRevenue }
        });
    } catch (err) {
        next(err);
    }
});
// 🌟 API THỐNG KÊ 100% SỐ THỰC TẾ TỪ DATABASE (BỎ HOÀN TOÀN SỐ ẢO 130 TRIỆU)
router.get('/analytics', async (req, res, next) => {
    try {
        // 1. Chỉ lấy các đơn đã thanh toán hoặc đã check-in (Bỏ đơn hủy và quá hạn)
        const bookings = await Booking.find({
            status: { $in: ['confirmed', 'checked_in', 'completed'] }
        }).sort({ createdAt: -1 });

        // 2. Tính toán tiền thật 100%
        const totalOrders = bookings.length;
        const totalRevenue = bookings.reduce((sum, b) => sum + (b.finalTotal || 0), 0);
        const totalRoomRevenue = bookings.reduce((sum, b) => sum + (b.roomTotal || 0), 0);
        const totalFnbRevenue = bookings.reduce((sum, b) => sum + (b.foodTotal || 0), 0);
        const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

        // 3. Phân bổ doanh thu thật theo 4 loại phòng
        const roomStats = {
            couple: 0,
            group4: 0,
            vip: 0
        };
        bookings.forEach(b => {
            const rId = b.roomId || '';
            if (rId.includes('couple')) roomStats.couple += (b.roomTotal || 0);
            else if (rId.includes('group')) roomStats.group4 += (b.roomTotal || 0);
            else if (rId.includes('vip')) roomStats.vip += (b.roomTotal || 0);
            else roomStats.couple += (b.roomTotal || 0);
        });

        // 4. Xếp hạng Top Phim THẬT (Chỉ thống kê phim khách đã từng đặt)
        const movieMap = {};
        bookings.forEach(b => {
            const title = b.movieTitle || "Phim chiếu rạp";
            if (!movieMap[title]) movieMap[title] = { title, slots: 0, revenue: 0 };
            movieMap[title].slots += 1;
            movieMap[title].revenue += (b.roomTotal || 0);
        });
        const topMovies = Object.values(movieMap).sort((a, b) => b.slots - a.slots).slice(0, 5);

        // 5. Xếp hạng Top Món F&B THẬT (Chỉ thống kê món khách đã gọi)
        const foodMap = {};
        bookings.forEach(b => {
            (b.foods || []).forEach(f => {
                const name = f.name || "Món ăn";
                if (!foodMap[name]) foodMap[name] = { name, sold: 0, revenue: 0 };
                foodMap[name].sold += (Number(f.quantity) || 1);
                foodMap[name].revenue += ((Number(f.price) || 0) * (Number(f.quantity) || 1));
            });
        });
        const topFnb = Object.values(foodMap).sort((a, b) => b.sold - a.sold).slice(0, 5);

        // 6. Gom nhóm doanh thu theo 7 ngày gần nhất (Ngày nào có đơn thì hiện tiền thật, không có thì 0đ)
        const today = new Date();
        const dateMap = {};

        // Khởi tạo sẵn 7 ngày gần nhất với doanh thu 0đ
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(today.getDate() - i);
            const iso = d.toISOString().split('T')[0];
            const dNum = String(d.getDate()).padStart(2, '0');
            const mNum = String(d.getMonth() + 1).padStart(2, '0');
            const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
            const label = `${dayNames[d.getDay()]}, ${dNum}/${mNum}`;

            dateMap[iso] = {
                date: iso,
                label: label,
                orders: 0,
                room: 0,
                fnb: 0,
                voucher: 0,
                net: 0
            };
        }

        // Đổ các đơn thật vào từng ngày
        bookings.forEach(b => {
            const d = b.date;
            if (dateMap[d]) {
                dateMap[d].orders += 1;
                dateMap[d].room += (b.roomTotal || 0);
                dateMap[d].fnb += (b.foodTotal || 0);
                dateMap[d].voucher += (b.voucherDiscount || 0);
                dateMap[d].net += (b.finalTotal || 0);
            }
        });

        const timelineLabels = Object.values(dateMap).map(item => item.label);
        const timelineRoomData = Object.values(dateMap).map(item => item.room);
        const timelineFnbData = Object.values(dateMap).map(item => item.fnb);
        const dailyAccounting = Object.values(dateMap).sort((a, b) => b.date.localeCompare(a.date));

        // Tỷ lệ lấp đầy tính trên 20 phòng chiếu:
        // 20 phòng * 14 tiếng mở cửa = 280 giờ công suất tối đa mỗi ngày
        const todayIso = today.toISOString().split('T')[0];
        const todayBookings = bookings.filter(b => b.date === todayIso);
        const todayHoursUsed = todayBookings.reduce((sum, b) => sum + (Number(b.duration) || 2), 0);
        const occupancyRate = ((todayHoursUsed / 280) * 100).toFixed(1);

        res.json({
            status: 'success',
            data: {
                kpis: {
                    totalOrders,
                    totalRevenue,
                    totalRoomRevenue,
                    totalFnbRevenue,
                    aov,
                    occupancyRate: `${occupancyRate}%`
                },
                timeline: {
                    labels: timelineLabels,
                    roomData: timelineRoomData,
                    fnbData: timelineFnbData
                },
                roomStats,
                topMovies,
                topFnb,
                dailyAccounting
            }
        });

    } catch (err) {
        next(err);
    }
});
module.exports = router;