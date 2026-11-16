import { CONFIG } from './config.js';

const BASE_URL = CONFIG.API_BASE_URL || 'http://localhost:5000';

async function fetchAPI(endpoint, { method = 'GET', body = null } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('chillflix_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${BASE_URL}${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : null
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Lỗi ${res.status}`);
    return data;
}

export const API = {
    // Auth
    login: (email, password) => fetchAPI('/api/auth/login', { method: 'POST', body: { email, password } }),
    register: (payload) => fetchAPI('/api/auth/register', { method: 'POST', body: payload }),
    getMe: () => fetchAPI('/api/auth/me'),

    // Phim TMDB
    getTrendingMovies: () => fetchAPI('/api/movies/trending'),
    getMovieDetail: (id) => fetchAPI(`/api/movies/${id}`),
    getMovieCredits: (id) => fetchAPI(`/api/movies/${id}/credits`),
    getSimilarMovies: (id) => fetchAPI(`/api/movies/${id}/similar`),
    getMovieTrailer: (id) => fetchAPI(`/api/movies/${id}/trailer`),

    // Đặt phòng
    createBooking: (payload) => fetchAPI('/api/bookings', { method: 'POST', body: payload }),
    confirmPayment: (bookingCode) => fetchAPI('/api/bookings/confirm-payment', { method: 'POST', body: { bookingCode } }),
    getTicket: (code) => fetchAPI(`/api/bookings/ticket/${code}`),
    getMyBookings: () => fetchAPI('/api/bookings/my'),
    cancelBooking: (code) => fetchAPI(`/api/bookings/cancel/${code}`, { method: 'PATCH' }),
    getRooms: (category = '') => fetchAPI(`/api/rooms${category ? `?category=${category}` : ''}`),
    updateCategoryStatus: (cat, isActive) => fetchAPI(`/api/rooms/category/${cat}/status`, { method: 'PATCH', body: { isActive } }),
    updateRoomStatus: (id, payload) => fetchAPI(`/api/rooms/${id}/status`, { method: 'PATCH', body: payload }),
    // F&B Menu API
    getMenuItems: (params = '') => fetchAPI(`/api/menu${params}`),
    createMenuItem: (payload) => fetchAPI('/api/menu', { method: 'POST', body: payload }),
    updateMenuItem: (id, payload) => fetchAPI(`/api/menu/${id}`, { method: 'PUT', body: payload }),
    toggleMenuAvailability: (id, isAvailable) => fetchAPI(`/api/menu/${id}/availability`, { method: 'PATCH', body: { isAvailable } }),
    deleteMenuItem: (id) => fetchAPI(`/api/menu/${id}`, { method: 'DELETE' }),

    // Voucher API
    getPromos: () => fetchAPI('/api/promo'),
    createPromo: (payload) => fetchAPI('/api/promo', { method: 'POST', body: payload }),
    togglePromoStatus: (code, isActive) => fetchAPI(`/api/promo/${code}/status`, { method: 'PATCH', body: { isActive } }),
    deletePromo: (code) => fetchAPI(`/api/promo/${code}`, { method: 'DELETE' }),
    validatePromoOnline: (payload) => fetchAPI('/api/promo/validate', { method: 'POST', body: payload }),
    claimVoucherOnline: (code) => fetchAPI('/api/auth/claim-voucher', { method: 'POST', body: { code } }),
    // Admin
    getAdminBookings: () => fetchAPI('/api/admin/bookings'),
    checkinBooking: (code) => fetchAPI(`/api/admin/bookings/${code}/checkin`, { method: 'PATCH' }),
    getAdminAnalyticsOnline: (range = '7days') => fetchAPI(`/api/admin/analytics?range=${range}`),

};

export const api = API;
export default API;