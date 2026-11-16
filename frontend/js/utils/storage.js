
const USER_KEY = 'chillflix_user';
const TOKEN_KEY = 'chillflix_token';
const BOOKING_KEY = 'chillflixBooking';

export const storage = {
    // 1. Quản lý Token đăng nhập
    getToken() {
        return localStorage.getItem(TOKEN_KEY) || null;
    },
    setToken(token) {
        localStorage.setItem(TOKEN_KEY, token);
    },
    clearToken() {
        localStorage.removeItem(TOKEN_KEY);
    },

    // 2. Quản lý thông tin User
    getUser() {
        try {
            const raw = localStorage.getItem(USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            console.error('Lỗi đọc user từ storage:', e);
            return null;
        }
    },
    setUser(userObj) {
        localStorage.setItem(USER_KEY, JSON.stringify(userObj));
    },
    clearUser() {
        localStorage.removeItem(USER_KEY);
    },

    // 3. Quản lý tiến trình đặt vé (session tạm)
    getTempBooking() {
        try {
            const raw = sessionStorage.getItem(BOOKING_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    },
    setTempBooking(data) {
        sessionStorage.setItem(BOOKING_KEY, JSON.stringify(data));
    },
    clearTempBooking() {
        sessionStorage.removeItem(BOOKING_KEY);
    },

    // 4. Xóa sạch khi đăng xuất
    clearAll() {
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.clear();
    }
};