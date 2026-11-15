// backend/controllers/promoController.js
const PromoCode = require('../models/PromoCode');

// 1. Lấy toàn bộ danh sách Voucher
exports.getAllPromos = async (req, res, next) => {
    try {
        const promos = await PromoCode.find().sort({ createdAt: -1 });
        res.json({ status: 'success', data: promos });
    } catch (err) {
        next(err);
    }
};

// 2. Tạo mã Voucher mới
exports.createPromo = async (req, res, next) => {
    try {
        const { code, discountType, discountValue, appliesTo, minOrderAmount, validFromHour, requiredRoomCategory } = req.body;
        const cleanCode = (code || '').trim().toUpperCase();

        const exists = await PromoCode.findOne({ code: cleanCode });
        if (exists) {
            return res.status(400).json({ status: 'error', message: 'Mã voucher này đã tồn tại!' });
        }

        const newPromo = await PromoCode.create({
            code: cleanCode,
            discountType: discountType || 'percent',
            discountValue: Number(discountValue) || 10,
            appliesTo: appliesTo || 'room',
            minOrderAmount: Number(minOrderAmount) || 0,
            validFromHour: validFromHour ? Number(validFromHour) : null,
            requiredRoomCategory: requiredRoomCategory || null,
            isActive: true
        });

        res.status(201).json({ status: 'success', data: newPromo });
    } catch (err) {
        next(err);
    }
};

// 3. Kiểm tra mã hợp lệ khi khách đặt phòng (Validate)
exports.validatePromo = async (req, res, next) => {
    try {
        const { code, roomTotal = 0, finalTotal = 0 } = req.body;
        const cleanCode = (code || '').trim().toUpperCase();

        const promo = await PromoCode.findOne({ code: cleanCode, isActive: true });
        if (!promo) {
            return res.status(404).json({ status: 'error', message: 'Mã giảm giá không hợp lệ hoặc đã hết hạn!' });
        }

        let discountAmount = 0;
        if (promo.discountType === 'percent') {
            const baseAmount = promo.appliesTo === 'total' ? Number(finalTotal) : Number(roomTotal);
            discountAmount = Math.round(baseAmount * (promo.discountValue / 100));
        } else {
            discountAmount = Number(promo.discountValue);
        }

        res.json({
            status: 'success',
            valid: true,
            data: {
                code: promo.code,
                discountType: promo.discountType,
                discountValue: promo.discountValue,
                discountAmount: Math.max(0, discountAmount)
            }
        });
    } catch (err) {
        next(err);
    }
};

// 4. Bật / Tắt trạng thái kích hoạt của Voucher
exports.togglePromoStatus = async (req, res, next) => {
    try {
        const { code } = req.params;
        const { isActive } = req.body;

        const updated = await PromoCode.findOneAndUpdate(
            { code: code.toUpperCase() },
            { isActive: Boolean(isActive) },
            { new: true }
        );

        if (!updated) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy voucher' });
        }

        res.json({ status: 'success', data: updated });
    } catch (err) {
        next(err);
    }
};

// 5. Xóa Voucher
exports.deletePromo = async (req, res, next) => {
    try {
        const { code } = req.params;
        const deleted = await PromoCode.findOneAndDelete({ code: code.toUpperCase() });
        if (!deleted) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy voucher để xóa' });
        }
        res.json({ status: 'success', message: 'Đã xóa voucher thành công' });
    } catch (err) {
        next(err);
    }
};