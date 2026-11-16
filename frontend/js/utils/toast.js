// frontend/js/utils/toast.js

// Tự động tạo container chứa thông báo nếu chưa có
function getToastContainer() {
    let container = document.getElementById('chillflix-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'chillflix-toast-container';
        container.style.cssText = `
            position: fixed;
            top: 24px;
            right: 24px;
            z-index: 99999;
            display: flex;
            flex-direction: column;
            gap: 10px;
            pointer-events: none;
        `;
        document.body.appendChild(container);
    }
    return container;
}

export function showToast(message, type = 'success', duration = 3000) {
    const container = getToastContainer();

    // Bảng màu đồng bộ CSS Variables của ChillFlix
    const colors = {
        success: { bg: '#181420', border: '#3FB950', icon: '✅', text: '#3FB950' },
        error:   { bg: '#181420', border: '#E5484D', icon: '❌', text: '#E5484D' },
        warning: { bg: '#181420', border: '#F5B544', icon: '⚠️', text: '#F5B544' },
        info:    { bg: '#181420', border: '#5AA9FF', icon: 'ℹ️', text: '#5AA9FF' }
    };

    const theme = colors[type] || colors.info;

    const toast = document.createElement('div');
    toast.style.cssText = `
        pointer-events: auto;
        min-width: 280px;
        max-width: 380px;
        background: ${theme.bg};
        border: 1px solid ${theme.border};
        box-shadow: 0 10px 30px rgba(0,0,0,0.6);
        border-radius: 8px;
        padding: 12px 18px;
        color: #F3EEF7;
        font-family: 'Be Vietnam Pro', sans-serif;
        font-size: 13.5px;
        display: flex;
        align-items: center;
        gap: 12px;
        opacity: 0;
        transform: translateX(30px);
        transition: all 250ms cubic-bezier(0.16, 1, 0.3, 1);
    `;

    toast.innerHTML = `
        <span style="font-size: 16px;">${theme.icon}</span>
        <span style="flex: 1; line-height: 1.4;">${message}</span>
    `;

    container.appendChild(toast);

    // Kích hoạt hiệu ứng trượt vào
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(0)';
    });

    // Tự động biến mất sau duration
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 250);
    }, duration);
}