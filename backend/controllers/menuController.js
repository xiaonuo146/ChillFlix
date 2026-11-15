// backend/controllers/menuController.js
const MenuItem = require('../models/MenuItem');

// 1. Lấy toàn bộ thực đơn F&B
exports.getAllMenuItems = async (req, res, next) => {
    try {
        const { category, search } = req.query;
        let query = {};

        if (category && category !== 'all') {
            query.category = category;
        }

        if (search) {
            query.name = { $regex: search, $options: 'i' };
        }

        const items = await MenuItem.find(query).sort({ category: 1, createdAt: -1 });
        res.json({ status: 'success', data: items });
    } catch (err) {
        next(err);
    }
};

// 2. Thêm món mới
exports.createMenuItem = async (req, res, next) => {
    try {
        const { name, category, price, originalPrice, description, imageUrl, tag } = req.body;
        const sku = 'SKU-' + Date.now().toString().slice(-6);

        const newItem = await MenuItem.create({
            sku,
            name,
            category,
            price: Number(price) || 0,
            originalPrice: originalPrice ? Number(originalPrice) : null,
            description,
            imageUrl,
            tag,
            isAvailable: true
        });

        res.status(201).json({ status: 'success', data: newItem });
    } catch (err) {
        next(err);
    }
};

// 3. Sửa thông tin món
exports.updateMenuItem = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updated = await MenuItem.findByIdAndUpdate(id, req.body, { new: true });
        if (!updated) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy món ăn' });
        }
        res.json({ status: 'success', data: updated });
    } catch (err) {
        next(err);
    }
};

// 4. Bật / Tắt trạng thái Còn hàng - Hết hàng
exports.toggleAvailability = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { isAvailable } = req.body;

        const updated = await MenuItem.findByIdAndUpdate(
            id,
            { isAvailable: Boolean(isAvailable) },
            { new: true }
        );

        if (!updated) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy món' });
        }

        res.json({ status: 'success', data: updated });
    } catch (err) {
        next(err);
    }
};

// 5. Xóa món
exports.deleteMenuItem = async (req, res, next) => {
    try {
        const { id } = req.params;
        const deleted = await MenuItem.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ status: 'error', message: 'Không tìm thấy món để xóa' });
        }
        res.json({ status: 'success', message: 'Đã xóa món thành công' });
    } catch (err) {
        next(err);
    }
};