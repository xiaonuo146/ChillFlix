/* ==========================================================================
   CHILLFLIX ADMIN - F&B & VOUCHER (FULL CODE ĐÃ LỌC SẠCH)
   ========================================================================== */
import { API } from '../../apiClient.js';
import { formatMoney } from '../../utils/formatters.js';
import { showToast } from '../../utils/toast.js';

let fnbList = [];
let voucherList = [];
let currentActiveTab = "food";
let currentSearch = "";
let currentCategory = "all";

document.addEventListener("DOMContentLoaded", () => {
    initClock();
    loadData();
    setupTabSwitching();
    setupSearchFilter();
    setupModals();
});

async function loadData() {
    try {
        const resMenu = await API.getMenuItems();
        if (resMenu && resMenu.data) {
            fnbList = resMenu.data.map(item => ({
                id: item._id,
                name: item.name,
                category: item.category,
                price: item.price,
                originalPrice: item.originalPrice,
                description: item.description,
                imageUrl: item.imageUrl,
                tag: item.tag,
                isAvailable: item.isAvailable !== false
            }));
        }
    } catch (e) {
        console.warn("Lỗi tải Menu từ Database:", e.message);
    }

    try {
        const resPromo = await API.getPromos();
        if (resPromo && resPromo.data) {
            voucherList = resPromo.data;
        }
    } catch (e) {
        console.warn("Lỗi tải Voucher từ Database:", e.message);
    }

    updateKpis();
    renderFnbTable();
    renderVoucherTable();
}

function saveData() {
    localStorage.setItem("chillflix_admin_menu", JSON.stringify(fnbList));
    localStorage.setItem("chillflix_admin_vouchers", JSON.stringify(voucherList));
    updateKpis();
}

function updateKpis() {
    const totalFood = fnbList.length;
    const availFood = fnbList.filter(f => f.isAvailable).length;
    const outFood = totalFood - availFood;
    const activeV = voucherList.filter(v => v.isActive).length;

    setText("kpiTotalFood", `${totalFood} <small>món</small>`);
    setText("kpiAvailableFood", `${availFood} <small>món</small>`);
    setText("kpiOutOfStockFood", `${outFood} <small>món</small>`);
    setText("kpiActiveVouchers", `${activeV} <small>mã</small>`);

    setText("countTabFood", totalFood);
    setText("countTabVoucher", voucherList.length);
}

function renderFnbTable() {
    const tbody = document.getElementById("fnbTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    let list = [...fnbList];
    if (currentCategory !== "all") list = list.filter(item => item.category === currentCategory);
    if (currentSearch) {
        list = list.filter(item => 
            item.name.toLowerCase().includes(currentSearch) || 
            (item.description && item.description.toLowerCase().includes(currentSearch))
        );
    }

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">Không tìm thấy món ăn nào phù hợp.</td></tr>`;
        return;
    }

    const catBadge = {
        combo: `<span class="badge badge--warning">🍿 Combo Ưu Đãi</span>`,
        drink: `<span class="badge badge--info">🍹 Đồ Uống Pha Chế</span>`,
        food:  `<span class="badge" style="background: var(--surface-2); color: var(--text);">🧀 Bắp Rang &amp; Snack</span>`
    };

    list.forEach(item => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="${item.imageUrl || 'https://picsum.photos/50/50'}" alt="${item.name}" style="width: 44px; height: 44px; border-radius: 6px; object-fit: cover; border: 1px solid var(--border);" onerror="this.src='https://picsum.photos/50/50'" />
                    <div>
                        <strong>${item.name}</strong>
                        <p style="font-size: 11.5px; color: var(--text-muted); margin: 2px 0 0; max-width: 280px; line-height: 1.4;">${item.description || ''}</p>
                    </div>
                </div>
            </td>
            <td>${catBadge[item.category] || item.category}</td>
            <td><strong style="color: var(--primary); font-size: 14.5px;">${formatMoney(item.price)}</strong></td>
            <td><span style="text-decoration: line-through; color: var(--text-muted); font-size: 12px;">${item.originalPrice ? formatMoney(item.originalPrice) : '--'}</span></td>
            <td>${item.tag ? `<span class="badge badge--danger">${item.tag}</span>` : '<span style="color: var(--text-muted); font-size: 12px;">--</span>'}</td>
            <td>
                <label class="switch-toggle-label">
                    <input type="checkbox" class="toggle-fnb-status" data-id="${item.id}" ${item.isAvailable ? 'checked' : ''} />
                    <span class="toggle-slider"></span>
                    <span class="toggle-text" style="font-size: 12px; font-weight: 600; color: ${item.isAvailable ? 'var(--success)' : 'var(--danger)'};">
                        ${item.isAvailable ? 'Đang phục vụ' : 'Hết hàng'}
                    </span>
                </label>
            </td>
            <td style="text-align: right; white-space: nowrap;">
                <button type="button" class="btn btn--outline btn-edit-fnb" data-id="${item.id}" style="height: 30px; padding: 0 10px; font-size: 11.5px; margin-right: 4px;">Sửa</button>
                <button type="button" class="btn btn--outline btn-del-fnb" data-id="${item.id}" style="height: 30px; padding: 0 8px; font-size: 11.5px; color: var(--danger); border-color: rgba(229,72,77,0.4);">✕</button>
            </td>
        `;

        tr.querySelector(".toggle-fnb-status").addEventListener("change", async (e) => {
            item.isAvailable = e.target.checked;
            try {
                if (item.id && typeof item.id === 'string') {
                    await API.toggleMenuAvailability(item.id, item.isAvailable);
                }
            } catch (err) {
                console.warn("Lưu offline tạm:", err.message);
            }
            saveData();
            renderFnbTable();
            showToast(`Món [${item.name}]: ${item.isAvailable ? 'Mở bán' : 'Báo hết hàng'}`, "info");
        });

        tr.querySelector(".btn-edit-fnb").addEventListener("click", () => openEditFnbModal(item));

        tr.querySelector(".btn-del-fnb").addEventListener("click", async () => {
            if (confirm(`Xóa món [${item.name}] khỏi thực đơn?`)) {
                try {
                    await API.deleteMenuItem(item.id);
                    showToast(`Đã xóa món [${item.name}]!`, "success");
                } catch (err) {
                    showToast("Lỗi xóa món: " + err.message, "error");
                }
                fnbList = fnbList.filter(f => String(f.id) !== String(item.id));
                saveData();
                renderFnbTable();
            }
        });

        tbody.appendChild(tr);
    });
}

function renderVoucherTable() {
    const tbody = document.getElementById("voucherTableBody");
    if (!tbody) return;
    tbody.innerHTML = "";

    let list = [...voucherList];
    if (currentSearch) {
        list = list.filter(v => v.code.toLowerCase().includes(currentSearch) || (v.desc && v.desc.toLowerCase().includes(currentSearch)));
    }

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">Chưa có voucher nào phù hợp.</td></tr>`;
        return;
    }

    const appMap = { room: "Tiền giờ phòng", total: "Tổng hóa đơn", fnb: "Ẩm thực F&B" };

    list.forEach(v => {
        const tr = document.createElement("tr");
        const valText = v.discountType === "percent" ? `${v.discountValue}%` : formatMoney(v.discountValue);

        tr.innerHTML = `
            <td><span class="t-code-pill" style="font-size: 14px; letter-spacing: 1px;">${v.code}</span></td>
            <td>${v.discountType === "percent" ? "Giảm theo phần trăm" : "Giảm tiền mặt"}</td>
            <td><strong style="color: var(--primary); font-size: 15px;">${valText}</strong></td>
            <td><span class="badge badge--info">${appMap[v.appliesTo] || v.appliesTo}</span></td>
            <td><span style="font-size: 12.5px;">📅 ${v.exp || '31/12/2026'}</span></td>
            <td>
                <label class="switch-toggle-label">
                    <input type="checkbox" class="toggle-voucher-status" data-code="${v.code}" ${v.isActive ? 'checked' : ''} />
                    <span class="toggle-slider"></span>
                    <span style="font-size: 12px; font-weight: 600; color: ${v.isActive ? 'var(--success)' : 'var(--danger)'};">
                        ${v.isActive ? 'Kích hoạt' : 'Tạm tắt'}
                    </span>
                </label>
            </td>
            <td style="text-align: right; white-space: nowrap;">
                <button type="button" class="btn btn--outline btn-edit-voucher" data-code="${v.code}" style="height: 30px; padding: 0 10px; font-size: 11.5px; margin-right: 4px;">Sửa</button>
                <button type="button" class="btn btn--outline btn-del-voucher" data-code="${v.code}" style="height: 30px; padding: 0 8px; font-size: 11.5px; color: var(--danger); border-color: rgba(229,72,77,0.4);">✕</button>
            </td>
        `;

        tr.querySelector(".toggle-voucher-status").addEventListener("change", async (e) => {
            v.isActive = e.target.checked;
            try {
                await API.togglePromoStatus(v.code, v.isActive);
                showToast(`Voucher [${v.code}]: ${v.isActive ? 'KÍCH HOẠT' : 'TẠM TẮT'}`, "info");
            } catch (err) {
                console.warn("Lỗi lưu voucher:", err.message);
            }
            saveData();
            renderVoucherTable();
        });

        tr.querySelector(".btn-edit-voucher").addEventListener("click", () => openEditVoucherModal(v));

        tr.querySelector(".btn-del-voucher").addEventListener("click", async () => {
            if (confirm(`Xác nhận xóa vĩnh viễn voucher [${v.code}]?`)) {
                try {
                    await API.deletePromo(v.code);
                    showToast(`Đã xóa voucher [${v.code}]!`, "success");
                } catch (err) {
                    showToast("Lỗi xóa voucher: " + err.message, "error");
                }
                voucherList = voucherList.filter(item => item.code !== v.code);
                saveData();
                renderVoucherTable();
            }
        });

        tbody.appendChild(tr);
    });
}

function setupTabSwitching() {
    const tabBtnFood = document.getElementById("tabBtnFood");
    const tabBtnVoucher = document.getElementById("tabBtnVoucher");
    const secFood = document.getElementById("sectionFoodTable");
    const secVoucher = document.getElementById("sectionVoucherTable");
    const addBtn = document.getElementById("btnOpenAddModal");
    const navFood = document.getElementById("navItemFnb");
    const navVoucher = document.getElementById("navItemVoucher");

    function switchTab(type) {
        currentActiveTab = type;
        if (type === "voucher") {
            tabBtnFood.classList.remove("active");
            tabBtnVoucher.classList.add("active");
            secFood.style.display = "none";
            secVoucher.style.display = "block";
            addBtn.innerHTML = "<span>+</span> Tạo Voucher Mới";
            navFood?.classList.remove("active");
            navVoucher?.classList.add("active");
            document.getElementById("filterCategorySelect").style.display = "none";
        } else {
            tabBtnVoucher.classList.remove("active");
            tabBtnFood.classList.add("active");
            secVoucher.style.display = "none";
            secFood.style.display = "block";
            addBtn.innerHTML = "<span>+</span> Thêm Món F&B Mới";
            navVoucher?.classList.remove("active");
            navFood?.classList.add("active");
            document.getElementById("filterCategorySelect").style.display = "block";
        }
    }

    tabBtnFood?.addEventListener("click", () => { window.location.hash = ""; switchTab("food"); });
    tabBtnVoucher?.addEventListener("click", () => { window.location.hash = "vouchers"; switchTab("voucher"); });

    if (window.location.hash === "#vouchers") switchTab("voucher");
    window.addEventListener("hashchange", () => {
        if (window.location.hash === "#vouchers") switchTab("voucher");
        else switchTab("food");
    });
}

function setupModals() {
    const addBtn = document.getElementById("btnOpenAddModal");
    const fnbDrawer = document.getElementById("modalFnbBox");
    const fnbOverlay = document.getElementById("modalFnbOverlay");
    const closeFnb = document.getElementById("btnCloseFnbModal");
    const vDrawer = document.getElementById("modalVoucherBox");
    const vOverlay = document.getElementById("modalVoucherOverlay");
    const closeV = document.getElementById("btnCloseVoucherModal");

    const closeAll = () => {
        fnbDrawer?.classList.remove("open");
        fnbOverlay?.classList.remove("open");
        vDrawer?.classList.remove("open");
        vOverlay?.classList.remove("open");
    };

    closeFnb?.addEventListener("click", closeAll);
    fnbOverlay?.addEventListener("click", closeAll);
    closeV?.addEventListener("click", closeAll);
    vOverlay?.addEventListener("click", closeAll);

    addBtn?.addEventListener("click", () => {
        if (currentActiveTab === "food") {
            document.getElementById("fnbModalTitle").textContent = "Thêm Món F&B Mới";
            document.getElementById("formFnbItem").reset();
            document.getElementById("fnbItemId").value = "";
            fnbDrawer?.classList.add("open");
            fnbOverlay?.classList.add("open");
        } else {
            document.getElementById("voucherModalTitle").textContent = "Tạo Mã Voucher Mới";
            document.getElementById("formVoucherItem").reset();
            document.getElementById("voucherItemOldCode").value = "";
            vDrawer?.classList.add("open");
            vOverlay?.classList.add("open");
        }
    });

    // SUBMIT MÓN F&B (DÙNG SHOWTOAST)
    document.getElementById("formFnbItem")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("fnbItemId").value;
        const name = document.getElementById("fnbItemName").value.trim();
        const category = document.getElementById("fnbItemCategory").value;
        const price = Number(document.getElementById("fnbItemPrice").value) || 0;
        const origPrice = Number(document.getElementById("fnbItemOrigPrice").value) || null;
        const tag = document.getElementById("fnbItemTag").value.trim();
        const img = document.getElementById("fnbItemImg").value.trim();
        const desc = document.getElementById("fnbItemDesc").value.trim();

        const payload = {
            name, category, price,
            originalPrice: origPrice, tag,
            imageUrl: img || "https://images.unsplash.com/photo-1585647347483-22b66260dfff?w=400",
            description: desc
        };

        try {
            if (id) await API.updateMenuItem(id, payload);
            else await API.createMenuItem(payload);

            await loadData();
            closeAll();
            showToast("✅ Đã lưu món F&B vào Database thành công!", "success");
        } catch (err) {
            showToast(err.message || "Không thể lưu món ăn!", "error");
        }
    });

    // SUBMIT VOUCHER (DUY NHẤT 1 HÀM, DÙNG SHOWTOAST)
    document.getElementById("formVoucherItem")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const oldCode = document.getElementById("voucherItemOldCode").value;
        const code = document.getElementById("vCode").value.trim().toUpperCase();
        const discountType = document.getElementById("vType").value;
        const discountValue = Number(document.getElementById("vValue").value) || 10;
        const appliesTo = document.getElementById("vAppliesTo").value;
        const exp = document.getElementById("vExp").value || "2026-12-31";
        const desc = document.getElementById("vDesc").value.trim();

        try {
            if (oldCode) await API.deletePromo(oldCode).catch(() => {});
            await API.createPromo({ code, discountType, discountValue, appliesTo, exp, desc });

            await loadData();
            closeAll();
            showToast(`🎟 Đã phát hành mã Voucher [${code}] thành công!`, "success");
        } catch (err) {
            showToast(err.message || "Mã voucher này đã tồn tại trong hệ thống!", "error");
        }
    });
}

function openEditFnbModal(item) {
    document.getElementById("fnbModalTitle").textContent = "Chỉnh Sửa Món F&B";
    document.getElementById("fnbItemId").value = item.id;
    document.getElementById("fnbItemName").value = item.name;
    document.getElementById("fnbItemCategory").value = item.category;
    document.getElementById("fnbItemPrice").value = item.price;
    document.getElementById("fnbItemOrigPrice").value = item.originalPrice || "";
    document.getElementById("fnbItemTag").value = item.tag || "";
    document.getElementById("fnbItemImg").value = item.imageUrl || "";
    document.getElementById("fnbItemDesc").value = item.description || "";

    document.getElementById("modalFnbBox")?.classList.add("open");
    document.getElementById("modalFnbOverlay")?.classList.add("open");
}

function openEditVoucherModal(v) {
    document.getElementById("voucherModalTitle").textContent = "Chỉnh Sửa Voucher";
    document.getElementById("voucherItemOldCode").value = v.code;
    document.getElementById("vCode").value = v.code;
    document.getElementById("vType").value = v.discountType;
    document.getElementById("vValue").value = v.discountValue;
    document.getElementById("vAppliesTo").value = v.appliesTo;
    document.getElementById("vExp").value = v.exp || "";
    document.getElementById("vDesc").value = v.desc || "";

    document.getElementById("modalVoucherBox")?.classList.add("open");
    document.getElementById("modalVoucherOverlay")?.classList.add("open");
}

function setupSearchFilter() {
    document.getElementById("tableLocalSearch")?.addEventListener("input", (e) => {
        currentSearch = e.target.value.trim().toLowerCase();
        if (currentActiveTab === "food") renderFnbTable();
        else renderVoucherTable();
    });

    document.getElementById("filterCategorySelect")?.addEventListener("change", (e) => {
        currentCategory = e.target.value;
        renderFnbTable();
    });
}

function initClock() {
    const clockEl = document.getElementById("adminLiveClock");
    if (!clockEl) return;
    const update = () => {
        const now = new Date();
        clockEl.textContent = `🕒 ${now.toLocaleTimeString('vi-VN')} · ${now.toLocaleDateString('vi-VN')}`;
    };
    update();
    setInterval(update, 1000);
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = val;
}