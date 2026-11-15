const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./config/db');
const Booking = require('./models/Booking');
const User = require('./models/User');
const Room = require('./models/Room');
const MenuItem = require('./models/MenuItem');
const PromoCode = require('./models/PromoCode');

const app = express();

// 1. TỰ ĐỘNG NẠP DỮ LIỆU GỐC NẾU DATABASE CHƯA ĐỦ
async function autoProvision() {
    try {
        // Tài khoản Admin
        const adminExists = await User.findOne({
    $or: [{ email: 'admin@chillflix.vn' }, { phone: '0988234567' }]
});
        if (!adminExists) {
            await User.create({
                fullName: 'Trần Minh Đạt (Quản Lý Rạp)',
                email: 'admin@chillflix.vn',
                phone: '0988234567',
                passwordHash: 'admin',
                role: 'admin',
                rank: 'Quản Trị Viên',
                points: 0
            });
            console.log(' [AUTO-SEED] Đã tạo tài khoản Admin: admin@chillflix.vn / admin');
        }

        // Tài khoản Khách
        const customerExists = await User.findOne({
            $or: [{ email: 'khachhang@chillflix.vn' }, { phone: '0912345678' }]
        });
        if (!customerExists) {
            await User.create({
                fullName: 'Trần Văn An',
                email: 'khachhang@chillflix.vn',
                phone: '0912345678',
                passwordHash: '123',
                role: 'customer',
                rank: 'Thành viên Mới',
                points: 0
            });
            console.log(' [AUTO-SEED] Đã tạo tài khoản Khách: khachhang@chillflix.vn / 123');
        }

        // 20 Phòng chiếu
         const roomCount = await Room.countDocuments();
        if (roomCount < 20) {
            await Room.deleteMany({});

            const roomsToSeed = [];

            // 1. 6 Phòng Couple Velvet (Tầng 2)
            for (let i = 1; i <= 6; i++) {
                roomsToSeed.push({
                    roomId: `couple_a_${String(i).padStart(2, '0')}`,
                    name: `Phòng Couple Velvet ${String(i).padStart(2, '0')}`,
                    category: 'couple',
                    roomType: 'couple_a',
                    capacityMax: 2,
                    pricePerHour: 120000,
                    audioSystem: 'Dolby Atmos 7.1',
                    tags: ['Laser 150"', 'Sofa Velvet', 'Tầng 2'],
                    cleanStatus: 'ready',
                    isActive: true
                });
            }

            // 2. 6 Phòng Couple Scandinavia (Tầng 2)
            for (let i = 1; i <= 6; i++) {
                roomsToSeed.push({
                    roomId: `couple_b_${String(i).padStart(2, '0')}`,
                    name: `Phòng Couple Scandinavia ${String(i).padStart(2, '0')}`,
                    category: 'couple',
                    roomType: 'couple_b',
                    capacityMax: 2,
                    pricePerHour: 120000,
                    audioSystem: 'Harman Kardon',
                    tags: ['Laser 120"', 'Sofa Da Bò', 'Tủ Snack', 'Tầng 2'],
                    cleanStatus: 'ready',
                    isActive: true
                });
            }

            // 3. 5 Phòng Nhóm 4 Thiên Kỷ (Tầng 3)
            for (let i = 1; i <= 5; i++) {
                roomsToSeed.push({
                    roomId: `group4_${String(i).padStart(2, '0')}`,
                    name: `Phòng Nhóm 4 Thiên Kỷ ${String(i).padStart(2, '0')}`,
                    category: 'group',
                    roomType: 'group4',
                    capacityMax: 6,
                    pricePerHour: 180000,
                    audioSystem: 'Dolby 7.1',
                    tags: ['Laser 180"', 'Máy PS5', 'Bàn Tiệc', 'Tầng 3'],
                    cleanStatus: 'ready',
                    isActive: true
                });
            }

            // 4. 3 Phòng VIP Penthouse Thiên Hà (Tầng 4)
            for (let i = 1; i <= 3; i++) {
                roomsToSeed.push({
                    roomId: `vip_${String(i).padStart(2, '0')}`,
                    name: `VIP Penthouse Thiên Hà ${String(i).padStart(2, '0')}`,
                    category: 'vip',
                    roomType: 'vip',
                    capacityMax: 12,
                    pricePerHour: 350000,
                    audioSystem: 'Dolby Atmos 9.2 + Trần Sao',
                    tags: ['Laser 220" Cong', 'Trần Sao', 'Minibar', 'Tầng 4'],
                    cleanStatus: 'ready',
                    isActive: true
                });
            }

            await Room.insertMany(roomsToSeed);
            console.log(' [AUTO-SEED] Đã nạp thành công trọn bộ 20 PHÒNG CHIẾU vào MongoDB!');
        }

        // 🌟 NẠP ĐỦ TRỌN BỘ 16 MÓN F&B VÀO MONGODB (NẾU DB CHƯA ĐỦ 16 MÓN)
        const menuCount = await MenuItem.countDocuments();
        if (menuCount < 16) {
            await MenuItem.deleteMany({});
            await MenuItem.insertMany([
                // 4 Combo
                { sku: 'CB-CPL-01', name: "Combo Couple Cine", category: "combo", tag: "Bán chạy", description: "1 Bắp phô mai lớn + 2 Trà đào cam sả + Khăn ướt thơm", price: 99000, originalPrice: 125000, imageUrl: "https://images.unsplash.com/photo-1585647347483-22b66260dfff?w=400", isAvailable: true },
                { sku: 'CB-SAV-02', name: "Combo Bắp Nước Tiết Kiệm", category: "combo", tag: "Best Seller", description: "1 Bắp bơ lớn tự chọn vị + 1 Nước ngọt ướp lạnh", price: 75000, originalPrice: 95000, imageUrl: "https://images.unsplash.com/photo-1578849278619-e73505e9610f?w=400", isAvailable: true },
                { sku: 'CB-GRP-03', name: "Combo Party Nhóm 4", category: "combo", tag: "Nhóm 4 người", description: "2 Bắp mix lớn + 1 Nachos sốt phô mai + 4 Trà trái cây", price: 169000, originalPrice: 215000, imageUrl: "https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=400", isAvailable: true },
                { sku: 'CB-NT-04',  name: "Combo Đêm Muộn Chill", category: "combo", tag: "Sau 21:00", description: "1 Khoai tây múi cau giòn nóng + 2 Trà hoa cúc mật ong ấm", price: 85000, originalPrice: 105000, imageUrl: "https://images.unsplash.com/photo-1576107232684-1279f390859f?w=400", isAvailable: true },

                // 7 Đồ uống
                { sku: 'DR-PCH-05', name: "Trà Đào Cam Sả Ủ Lạnh", category: "drink", tag: "Bán chạy", description: "Vị trà thanh mát, đào ngâm giòn ngọt, thoảng hương sả tươi", price: 38000, imageUrl: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400", isAvailable: true },
                { sku: 'DR-AVO-06', name: "Trà Sữa Bơ Nướng Cine", category: "drink", tag: "Hot Trend", description: "Trà Oolong nướng đậm vị quyện lớp kem bơ sánh mịn béo ngậy", price: 45000, imageUrl: "https://images.unsplash.com/photo-1558857563-b371033873b8?w=400", isAvailable: true },
                { sku: 'DR-COF-07', name: "Cà Phê Muối Kem Béo", category: "drink", tag: "", description: "Cà phê pha phin truyền thống phủ lớp kem muối mặn dịu", price: 35000, imageUrl: "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=400", isAvailable: true },
                { sku: 'DR-FLW-08', name: "Trà Hoa Cúc Mật Ong", category: "drink", tag: "Thư giãn", description: "Hoa cúc sấy lạnh kết hợp mật ong rừng giúp thư giãn tinh thần", price: 39000, imageUrl: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400", isAvailable: true },
                { sku: 'DR-MTC-09', name: "Matcha Latte Kem Sữa", category: "drink", tag: "", description: "Bột Matcha Nhật Bản đánh bông cùng sữa tươi thanh trùng", price: 42000, imageUrl: "https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=400", isAvailable: true },
                { sku: 'DR-SDA-10', name: "Soda Việt Quất Bạc Hà", category: "drink", tag: "", description: "Sảng khoái lăn tăn gas cùng mứt việt quất và lá bạc hà tươi", price: 38000, imageUrl: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400", isAvailable: true },
                { sku: 'DR-COL-11', name: "Coca-Cola / Sprite Tươi", category: "drink", tag: "", description: "Lon 320ml ướp lạnh sâu kèm ly đá viên tinh khiết", price: 22000, imageUrl: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=400", isAvailable: true },

                // 5 Bắp & Snack
                { sku: 'SN-POP-12', name: "Bắp Phô Mai Caramel Mix", category: "food", tag: "Bán chạy", description: "Bắp nổ tươi tại chỗ, áo đều sốt caramel và bột phô mai béo thơm", price: 49000, imageUrl: "https://images.unsplash.com/photo-1505686994434-e3cc5abf1330?w=400", isAvailable: true },
                { sku: 'SN-NCH-13', name: "Nachos Giòn & Sốt Phô Mai", category: "food", tag: "Mới", description: "Bánh ngô Mexico giòn tan chấm sốt phô mai ấm và salsa cà chua", price: 55000, imageUrl: "https://images.unsplash.com/photo-1582169296194-e4d644c48063?w=400", isAvailable: true },
                { sku: 'SN-POT-14', name: "Khoai Tây Múi Cau Thảo Mộc", category: "food", tag: "", description: "Khoai tây nguyên vỏ chiên vàng giòn lắc lá hương thảo", price: 35000, imageUrl: "https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400", isAvailable: true },
                { sku: 'SN-CHI-15', name: "Gà Popcorn Chiên Giòn", category: "food", tag: "", description: "Gà viên chiên nóng giòn rụm dùng kèm tương ớt mận", price: 59000, imageUrl: "https://images.unsplash.com/photo-1562967914-608f82629710?w=400", isAvailable: true },
                { sku: 'SN-SAU-16', name: "Xúc Xích Đức Áp Chảo", category: "food", tag: "", description: "Xúc xích xông khói khía mặt nướng thơm lừng kèm mù tạt mật ong", price: 39000, imageUrl: "https://images.unsplash.com/photo-1619740455993-9e612b1af08a?w=400", isAvailable: true }
            ]);
            console.log('🍿 [AUTO-SEED] Đã cập nhật đủ trọn bộ 16 món F&B vào MongoDB!');
        }

        // Voucher mẫu
        const promoCount = await PromoCode.countDocuments();
        if (promoCount === 0) {
            await PromoCode.insertMany([
                { code: 'PHIM20', discountType: 'percent', discountValue: 20, appliesTo: 'room', isActive: true },
                { code: 'CHILL10', discountType: 'percent', discountValue: 10, appliesTo: 'total', validFromHour: 21, isActive: true },
                { code: 'FNBCOUPLE', discountType: 'fixed', discountValue: 45000, appliesTo: 'fnb', requiredRoomCategory: 'couple', isActive: true }
            ]);
            console.log('🏷 [AUTO-SEED] Đã nạp 3 Voucher mẫu vào MongoDB!');
        }
    } catch (err) {
        console.error('Lỗi auto-provision:', err.message);
    }
}

// 2. KẾT NỐI DB VÀ CHẠY AUTO-PROVISION
connectDB().then(() => {
    autoProvision();
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// Giới hạn tần suất đăng nhập
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: { status: 'error', message: 'Quá nhiều yêu cầu thử lại sau 15 phút' }
});

// 3. MOUNT ROUTE CHUẨN MVC
app.use('/api/auth', authLimiter, require('./routes/authRoutes'));
app.use('/api/movies', require('./routes/movieRoutes'));
app.use('/api/bookings', require('./routes/bookingRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/menu', require('./routes/menuRoutes'));
app.use('/api/promo', require('./routes/promoRoutes'));
app.use('/api/rooms', require('./routes/roomRoutes'));

// 4. TIẾN TRÌNH DỌN PHÒNG QUÁ HẠN 10 PHÚT
setInterval(async () => {
    try {
        const result = await Booking.updateMany(
            { status: 'pending', holdExpiresAt: { $lt: new Date() } },
            { status: 'expired' }
        );
        if (result.modifiedCount > 0) {
            console.log(`🧹 Đã giải phóng ${result.modifiedCount} phòng giữ chỗ hết hạn.`);
        }
    } catch (e) {
        console.error('Lỗi cron giải phóng phòng:', e.message);
    }
}, 60 * 1000);

// Xử lý 404
app.use((req, res) => res.status(404).json({ status: 'error', message: 'Endpoint không tồn tại' }));

// Global Error Handler
app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.statusCode || 500).json({
        status: 'error',
        message: process.env.NODE_ENV === 'production' ? 'Lỗi máy chủ' : err.message
    });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, (err) => {
    if (err) return console.error('Không khởi động được:', err);
    console.log(`🚀 ChillFlix Backend chạy tại http://localhost:${PORT}`);
});