
const Booking = require('../models/Booking');

// 1. Lấy toàn bộ đơn đặt phòng
exports.getAllBookings = async (req, res, next) => {
    try {
        const bookings = await Booking.find().sort({ createdAt: -1 });
        res.json({ status: 'success', data: bookings });
    } catch (err) {
        next(err);
    }
};

// 2. Check-in đơn đặt phòng
exports.checkinBooking = async (req, res, next) => {
    try {
        const booking = await Booking.findOne({ bookingCode: req.params.code });
        if (!booking) return res.status(404).json({ status: 'error', message: 'Không tìm thấy đơn' });
        
        if (booking.status === 'cancelled') {
            return res.status(400).json({ status: 'error', message: 'Đơn này ĐÃ BỊ HỦY! Không thể check-in.' });
        }
        if (booking.status === 'expired') {
            return res.status(400).json({ status: 'error', message: 'Đơn này đã hết hạn giữ chỗ 10 phút.' });
        }
        if (booking.status === 'checked_in') {
            return res.status(400).json({ status: 'error', message: 'Đơn này đã được check-in trước đó.' });
        }

        booking.status = 'checked_in';
        await booking.save();
        res.json({ status: 'success', data: booking });
    } catch (err) {
        next(err);
    }
};

// 3. Thống kê Dashboard nhanh
exports.getDashboardSummary = async (req, res, next) => {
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
};

// 4. Báo cáo Analytics chi tiết
exports.getAnalytics = async (req, res, next) => {
    try {
        // Đọc tham số range từ Frontend gửi lên: 'today', '7days', hoặc '30days'
        const range = req.query.range || '7days';

        const allBookings = await Booking.find({
            status: { $in: ['confirmed', 'checked_in', 'completed'] }
        }).sort({ createdAt: -1 });

        const today = new Date();
        const todayIso = today.toISOString().split('T')[0];

        // 1. Xác định số ngày cần lọc
        let daysToFilter = 7;
        if (range === 'today') daysToFilter = 1;
        else if (range === '30days') daysToFilter = 30;

        // 2. Tạo mảng các ngày tương ứng
        const dateMap = {};
        for (let i = daysToFilter - 1; i >= 0; i--) {
            const d = new Date();
            d.setDate(today.getDate() - i);
            const iso = d.toISOString().split('T')[0];
            const dNum = String(d.getDate()).padStart(2, '0');
            const mNum = String(d.getMonth() + 1).padStart(2, '0');
            const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
            const label = range === 'today' ? `Hôm nay, ${dNum}/${mNum}` : `${dayNames[d.getDay()]}, ${dNum}/${mNum}`;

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

        // 3. Chỉ tính tiền của các đơn thuộc khoảng thời gian được chọn
        const targetBookings = allBookings.filter(b => dateMap[b.date]);

        targetBookings.forEach(b => {
            if (dateMap[b.date]) {
                dateMap[b.date].orders += 1;
                dateMap[b.date].room += (b.roomTotal || 0);
                dateMap[b.date].fnb += (b.foodTotal || 0);
                dateMap[b.date].voucher += (b.voucherDiscount || 0);
                dateMap[b.date].net += (b.finalTotal || 0);
            }
        });

        const totalOrders = targetBookings.length;
        const totalRevenue = targetBookings.reduce((sum, b) => sum + (b.finalTotal || 0), 0);
        const totalRoomRevenue = targetBookings.reduce((sum, b) => sum + (b.roomTotal || 0), 0);
        const totalFnbRevenue = targetBookings.reduce((sum, b) => sum + (b.foodTotal || 0), 0);
        const aov = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

        // Cơ cấu phòng theo khoảng thời gian chọn
        const roomStats = { couple: 0, group4: 0, vip: 0 };
        targetBookings.forEach(b => {
            const rId = (b.roomId || '').toLowerCase();
            if (rId.includes('couple')) roomStats.couple += (b.roomTotal || 0);
            else if (rId.includes('group')) roomStats.group4 += (b.roomTotal || 0);
            else if (rId.includes('vip')) roomStats.vip += (b.roomTotal || 0);
            else roomStats.couple += (b.roomTotal || 0);
        });

        // Top Phim
        const movieMap = {};
        targetBookings.forEach(b => {
            const title = b.movieTitle || "Phim";
            if (!movieMap[title]) movieMap[title] = { title, slots: 0, revenue: 0 };
            movieMap[title].slots += 1;
            movieMap[title].revenue += (b.roomTotal || 0);
        });
        const topMovies = Object.values(movieMap).sort((a, b) => b.slots - a.slots).slice(0, 5);

        // Top Món ăn
        const foodMap = {};
        targetBookings.forEach(b => {
            (b.foods || []).forEach(f => {
                const name = f.name || "Món ăn";
                if (!foodMap[name]) foodMap[name] = { name, sold: 0, revenue: 0 };
                foodMap[name].sold += (Number(f.quantity) || 1);
                foodMap[name].revenue += ((Number(f.price) || 0) * (Number(f.quantity) || 1));
            });
        });
        const topFnb = Object.values(foodMap).sort((a, b) => b.sold - a.sold).slice(0, 5);

        res.json({
            status: 'success',
            data: {
                kpis: {
                    totalOrders,
                    totalRevenue,
                    totalRoomRevenue,
                    totalFnbRevenue,
                    aov,
                    occupancyRate: `${((totalOrders / (20 * daysToFilter)) * 100).toFixed(1)}%`
                },
                timeline: {
                    labels: Object.values(dateMap).map(item => item.label),
                    roomData: Object.values(dateMap).map(item => item.room),
                    fnbData: Object.values(dateMap).map(item => item.fnb)
                },
                roomStats,
                topMovies,
                topFnb,
                dailyAccounting: Object.values(dateMap).sort((a, b) => b.date.localeCompare(a.date))
            }
        });
    } catch (err) {
        next(err);
    }
};