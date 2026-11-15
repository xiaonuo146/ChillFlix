
const express = require('express');
const router = express.Router();
const Room = require('../models/Room');

// 1. Lấy danh sách toàn bộ 20 phòng chiếu
router.get('/', async (req, res, next) => {
    try {
        const { category } = req.query;
        let query = {};
        if (category && category !== 'all') {
            query.category = category;
        }
        const rooms = await Room.find(query).sort({ roomId: 1 });
        res.json({ status: 'success', data: rooms });
    } catch (err) {
        next(err);
    }
});

// 2. Cập nhật trạng thái dọn dẹp hoặc bảo trì phòng
router.patch('/:id/status', async (req, res, next) => {
    try {
        const { id } = req.params;
        const { cleanStatus, isActive } = req.body;
        const updateData = {};
        if (cleanStatus) updateData.cleanStatus = cleanStatus;
        if (typeof isActive === 'boolean') updateData.isActive = isActive;

        const updated = await Room.findOneAndUpdate(
            { $or: [{ roomId: id }, { _id: id }] },
            updateData,
            { new: true }
        );

        res.json({ status: 'success', data: updated });
    } catch (err) {
        next(err);
    }
});

module.exports = router;