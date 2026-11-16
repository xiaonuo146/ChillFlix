// backend/routes/roomRoutes.js
const express = require('express');
const router = express.Router();
const Room = require('../models/Room');

// 1. Lấy danh sách toàn bộ phòng từ MongoDB
router.get('/', async (req, res, next) => {
    try {
        const { category } = req.query;
        let query = {};
        if (category && category !== 'all') {
            query.$or = [{ category }, { roomType: category }];
        }
        const rooms = await Room.find(query).sort({ roomId: 1 });
        res.json({ status: 'success', data: rooms });
    } catch (err) {
        next(err);
    }
});

// 2. BẬT/TẮT CẢ PHÂN KHÚC (BẮT BUỘC ĐẶT TRÊN :id ĐỂ KHÔNG BỊ LỖI 404)
router.patch('/category/:cat/status', async (req, res, next) => {
    try {
        const { cat } = req.params;
        const { isActive } = req.body;

        await Room.updateMany(
            { 
                $or: [
                    { roomType: cat },
                    { category: cat },
                    { roomId: { $regex: `^${cat}`, $options: 'i' } }
                ] 
            },
            { $set: { isActive: Boolean(isActive) } }
        );

        res.json({ status: 'success', message: `Đã cập nhật trạng thái loại phòng [${cat}]` });
    } catch (err) {
        next(err);
    }
});

// 3. BẬT/TẮT TỪNG PHÒNG LẺ TRONG 20 PHÒNG (Ví dụ tắt riêng couple_a_02)
router.patch('/:id/status', async (req, res, next) => {
    try {
        const { id } = req.params;
        const { cleanStatus, isActive } = req.body;
        const updateData = {};
        if (cleanStatus) updateData.cleanStatus = cleanStatus;
        if (typeof isActive === 'boolean') updateData.isActive = isActive;

        const updated = await Room.findOneAndUpdate(
            { $or: [{ roomId: id }, { _id: id }] },
            { $set: updateData },
            { new: true }
        );

        if (!updated) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy phòng' });
        }

        res.json({ status: 'success', data: updated });
    } catch (err) {
        next(err);
    }
});

module.exports = router;