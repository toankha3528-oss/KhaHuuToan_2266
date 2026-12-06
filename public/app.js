const state = {
  token: localStorage.getItem('kht_token') || '',
  user: null,
  categories: [],
  brands: [],
  cart: { items: [], summary: { itemCount: 0, totalQuantity: 0, subtotal: 0, shippingFee: 0, totalAmount: 0 } },
  adminTab: 'products',
};

const STATUS_LABELS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao thành công',
  CANCELLED: 'Đã hủy',
};

function formatVND(value) {
  return Number(value || 0).toLocaleString('vi-VN') + ' ₫';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || 'Yêu cầu thất bại';
    throw new Error(msg);
  }
  return data;
}

function openModal(id) {
  if (id === 'auth-modal') {
    document.querySelectorAll('[data-auth-tab]').forEach((b) => {
      const isLogin = b.dataset.authTab === 'login';
      b.classList.toggle('active', isLogin);
      b.setAttribute('aria-selected', String(isLogin));
    });
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('auth-modal-title').textContent = 'Đăng nhập tài khoản';
  }
  document.getElementById(id).classList.remove('hidden');
}
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function updateHeaderUI() {
  const authBtn = document.getElementById('auth-nav-btn');
  const adminLink = document.getElementById('nav-admin-link');
  const cartCount = document.getElementById('cart-count');

  cartCount.textContent = state.cart?.summary?.totalQuantity || 0;

  if (state.user) {
    authBtn.textContent = state.user.fullName.split(' ').slice(-2).join(' ');
    authBtn.onclick = () => { location.hash = '#account'; };
    adminLink.classList.toggle('hidden', state.user.role !== 'admin');
  } else {
    authBtn.textContent = 'Đăng nhập';
    authBtn.onclick = () => openModal('auth-modal');
    adminLink.classList.add('hidden');
  }
}

async function refreshSession() {
  if (!state.token) {
    state.user = null;
    state.cart = { items: [], summary: { itemCount: 0, totalQuantity: 0, subtotal: 0, shippingFee: 0, totalAmount: 0 } };
    updateHeaderUI();
    return;
  }
  try {
    const { user } = await api('/api/auth/me');
    state.user = user;
    state.cart = await api('/api/cart');
  } catch {
    state.token = '';
    localStorage.removeItem('kht_token');
    state.user = null;
  }
  updateHeaderUI();
}

async function loadMeta() {
  const meta = await api('/api/products/meta/categories');
  state.categories = meta.categories || [];
  state.brands = meta.brands || [];
}

function productCardHtml(p) {
  return `
    <article class="product-card">
      <a href="#product/${p.id}" class="product-thumb">
        <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" />
        ${p.badge ? `<span class="product-badge">${escapeHtml(p.badge)}</span>` : ''}
        ${p.discountPercent > 0 ? `<span class="discount-pill">-${p.discountPercent}%</span>` : ''}
      </a>
      <div class="product-body">
        <span class="product-brand">${escapeHtml(p.brand)} · ${escapeHtml(p.categoryName)}</span>
        <a href="#product/${p.id}" class="product-title">${escapeHtml(p.name)}</a>
        <div class="spec-chips">
          <span class="spec-chip">${escapeHtml(p.specs.cpu.split('(')[0].trim())}</span>
          <span class="spec-chip">${escapeHtml(p.specs.ram)}</span>
          <span class="spec-chip">${escapeHtml(p.specs.storage)}</span>
        </div>
        <div class="price-row">
          <span class="price-current">${formatVND(p.price)}</span>
          ${p.originalPrice > p.price ? `<span class="price-old">${formatVND(p.originalPrice)}</span>` : ''}
        </div>
        <div class="card-meta">
          <span class="rating-star">★ ${p.rating.toFixed(1)} (${p.reviewCount})</span>
          <span>${p.stock > 0 ? `Còn ${p.stock} máy` : 'Tạm hết hàng'}</span>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-primary btn-sm" data-add-cart="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
            Thêm vào giỏ
          </button>
          <a href="#product/${p.id}" class="btn btn-outline btn-sm">Chi tiết</a>
        </div>
      </div>
    </article>
  `;
}

async function handleAddToCart(productId, quantity = 1) {
  if (!state.user) {
    showToast('Vui lòng đăng nhập để thêm laptop vào giỏ hàng', 'error');
    openModal('auth-modal');
    return;
  }
  try {
    state.cart = await api('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId: Number(productId), quantity: Number(quantity) }),
    });
    updateHeaderUI();
    showToast('Đã thêm sản phẩm vào giỏ hàng');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ==================== VIEWS ==================== */

async function renderHome(root) {
  const { data: featured } = await api('/api/products?featured=true&pageSize=8');
  root.innerHTML = `
    <div class="container">
      <section class="hero">
        <div>
          <span class="hero-kicker">Mùa tựu trường & Đồ án 2026 · Ưu đãi tới 12%</span>
          <h1>Chọn Laptop Chuẩn Hiệu Năng Cho Lập Trình, Đồ Họa & Gaming</h1>
          <p>
            Hệ thống bán lẻ laptop chính hãng 100% nguyên seal từ Apple, Dell, ASUS, Lenovo, HP, MSI, Acer.
            Cấu hình minh bạch, kiểm tra trực tiếp và bảo hành điện tử 24 tháng.
          </p>
          <div class="hero-actions">
            <a href="#products" class="btn btn-primary">Khám phá ngay 16+ mẫu Laptop</a>
            <a href="#products?category=gaming" class="btn btn-outline">Xem Laptop Gaming RTX</a>
          </div>
          <div class="hero-stats">
            <div><strong>16+</strong><span>Mẫu laptop mới nhất</span></div>
            <div><strong>24 tháng</strong><span>Bảo hành chính hãng</span></div>
            <div><strong>4.9 / 5</strong><span>Đánh giá khách hàng</span></div>
          </div>
        </div>
        <div class="hero-visual">
          <img src="/assets/laptops/macbook-pro.svg" alt="Apple MacBook Pro 14 M4 nổi bật" />
        </div>
      </section>

      <section class="trust-strip" aria-label="Cam kết dịch vụ">
        <div class="trust-card"><div class="trust-icon">✓</div><div><strong>100% Chính hãng</strong><span>Đầy đủ hóa đơn VAT & tem niêm phong</span></div></div>
        <div class="trust-card"><div class="trust-icon">↻</div><div><strong>1 đổi 1 trong 15 ngày</strong><span>Đổi mới ngay nếu có lỗi phần cứng</span></div></div>
        <div class="trust-card"><div class="trust-icon">⚡</div><div><strong>Giao nhanh 2 giờ</strong><span>Miễn phí giao hàng đơn từ 15 triệu</span></div></div>
        <div class="trust-card"><div class="trust-icon">★</div><div><strong>Hỗ trợ sinh viên CNTT</strong><span>Cài đặt môi trường lập trình miễn phí</span></div></div>
      </section>

      <section>
        <div class="section-head">
          <div>
            <h2>Danh mục theo nhu cầu</h2>
            <p>Lọc nhanh dòng laptop tối ưu cho công việc và học tập của bạn</p>
          </div>
          <a href="#products" class="btn btn-outline btn-sm">Xem tất cả</a>
        </div>
        <div class="category-grid">
          ${state.categories.map((c) => `
            <a href="#products?category=${encodeURIComponent(c.slug)}" class="category-card">
              <strong>${escapeHtml(c.name)}</strong>
              <span>${c.productCount} sản phẩm</span>
            </a>
          `).join('')}
        </div>
      </section>

      <section>
        <div class="section-head">
          <div>
            <h2>Laptop nổi bật & bán chạy</h2>
            <p>Những cấu hình được sinh viên kỹ thuật và doanh nhân lựa chọn nhiều nhất</p>
          </div>
          <a href="#products" class="btn btn-primary btn-sm">Xem toàn bộ danh mục →</a>
        </div>
        <div class="product-grid">
          ${featured.map(productCardHtml).join('')}
        </div>
      </section>
    </div>
  `;
}

async function renderProducts(root, queryStr) {
  const params = new URLSearchParams(queryStr);
  const query = {
    search: params.get('search') || '',
    category: params.get('category') || '',
    brand: params.get('brand') || '',
    ram: params.get('ram') || '',
    maxPrice: params.get('maxPrice') || '',
    sortBy: params.get('sortBy') || 'featured',
    page: params.get('page') || '1',
  };

  const apiQs = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => { if (v) apiQs.set(k, v); });
  apiQs.set('pageSize', '9');

  const result = await api(`/api/products?${apiQs.toString()}`);

  root.innerHTML = `
    <div class="container">
      <div class="breadcrumb">
        <a href="#home">Trang chủ</a><span>/</span><strong>Danh sách Laptop</strong>
      </div>
      <div class="catalog-layout">
        <aside class="filter-panel" aria-label="Bộ lọc sản phẩm">
          <h3>Bộ lọc tìm kiếm</h3>
          <form id="filter-form">
            <div class="filter-group">
              <label for="f-search">Từ khóa</label>
              <input id="f-search" type="search" value="${escapeHtml(query.search)}" placeholder="Tên máy, CPU, RTX..." />
            </div>
            <div class="filter-group">
              <label for="f-category">Nhu cầu sử dụng</label>
              <select id="f-category">
                <option value="">Tất cả danh mục</option>
                ${state.categories.map((c) => `<option value="${escapeHtml(c.slug)}" ${query.category === c.slug ? 'selected' : ''}>${escapeHtml(c.name)} (${c.productCount})</option>`).join('')}
              </select>
            </div>
            <div class="filter-group">
              <label for="f-brand">Thương hiệu</label>
              <select id="f-brand">
                <option value="">Tất cả thương hiệu</option>
                ${state.brands.map((b) => `<option value="${escapeHtml(b.brand)}" ${query.brand.toLowerCase() === b.brand.toLowerCase() ? 'selected' : ''}>${escapeHtml(b.brand)} (${b.productCount})</option>`).join('')}
              </select>
            </div>
            <div class="filter-group">
              <label for="f-ram">Dung lượng RAM</label>
              <select id="f-ram">
                <option value="">Tất cả RAM</option>
                <option value="16GB" ${query.ram === '16GB' ? 'selected' : ''}>16GB</option>
                <option value="32GB" ${query.ram === '32GB' ? 'selected' : ''}>32GB</option>
              </select>
            </div>
            <div class="filter-group">
              <label for="f-price">Ngân sách tối đa</label>
              <select id="f-price">
                <option value="">Mọi mức giá</option>
                <option value="20000000" ${query.maxPrice === '20000000' ? 'selected' : ''}>Dưới 20 triệu</option>
                <option value="30000000" ${query.maxPrice === '30000000' ? 'selected' : ''}>Dưới 30 triệu</option>
                <option value="45000000" ${query.maxPrice === '45000000' ? 'selected' : ''}>Dưới 45 triệu</option>
              </select>
            </div>
            <div class="filter-group">
              <label for="f-sort">Sắp xếp theo</label>
              <select id="f-sort">
                <option value="featured" ${query.sortBy === 'featured' ? 'selected' : ''}>Nổi bật nhất</option>
                <option value="priceAsc" ${query.sortBy === 'priceAsc' ? 'selected' : ''}>Giá: Thấp đến Cao</option>
                <option value="priceDesc" ${query.sortBy === 'priceDesc' ? 'selected' : ''}>Giá: Cao đến Thấp</option>
                <option value="rating" ${query.sortBy === 'rating' ? 'selected' : ''}>Đánh giá cao nhất</option>
              </select>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="submit" class="btn btn-primary btn-sm" style="flex:1;">Áp dụng</button>
              <button type="button" id="reset-filter-btn" class="btn btn-outline btn-sm">Đặt lại</button>
            </div>
          </form>
        </aside>

        <div>
          <div class="catalog-toolbar">
            <div>
              <strong>Tìm thấy ${result.pagination.totalItems} sản phẩm laptop</strong>
              ${query.search ? ` cho từ khóa "<em>${escapeHtml(query.search)}</em>"` : ''}
            </div>
            <span style="font-size:13px; color:var(--text-muted);">Trang ${result.pagination.page} / ${result.pagination.totalPages}</span>
          </div>

          ${result.data.length === 0 ? `
            <div class="empty-state">
              <h3>Không tìm thấy laptop phù hợp</h3>
              <p>Hãy thử nới lỏng bộ lọc giá, hãng hoặc nhập từ khóa tìm kiếm khác.</p>
              <a href="#products" class="btn btn-primary btn-sm">Xem toàn bộ sản phẩm</a>
            </div>
          ` : `
            <div class="product-grid catalog-grid">
              ${result.data.map(productCardHtml).join('')}
            </div>
            <div class="pagination">
              ${Array.from({ length: result.pagination.totalPages }, (_, i) => i + 1).map((p) => `
                <button type="button" class="page-btn ${p === result.pagination.page ? 'active' : ''}" data-page="${p}">${p}</button>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    </div>
  `;

  document.getElementById('filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const next = new URLSearchParams();
    const vals = {
      search: document.getElementById('f-search').value.trim(),
      category: document.getElementById('f-category').value,
      brand: document.getElementById('f-brand').value,
      ram: document.getElementById('f-ram').value,
      maxPrice: document.getElementById('f-price').value,
      sortBy: document.getElementById('f-sort').value,
    };
    Object.entries(vals).forEach(([k, v]) => { if (v) next.set(k, v); });
    location.hash = `#products?${next.toString()}`;
  });

  document.getElementById('reset-filter-btn').addEventListener('click', () => {
    location.hash = '#products';
  });

  root.querySelectorAll('[data-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = new URLSearchParams(queryStr);
      next.set('page', btn.dataset.page);
      location.hash = `#products?${next.toString()}`;
    });
  });
}

async function renderProductDetail(root, id) {
  const { data: p, reviews, related } = await api(`/api/products/${encodeURIComponent(id)}`);
  let selectedQty = 1;

  root.innerHTML = `
    <div class="container">
      <div class="breadcrumb">
        <a href="#home">Trang chủ</a><span>/</span>
        <a href="#products">Sản phẩm</a><span>/</span>
        <a href="#products?category=${encodeURIComponent(p.categorySlug)}">${escapeHtml(p.categoryName)}</a><span>/</span>
        <strong>${escapeHtml(p.name)}</strong>
      </div>

      <section class="detail-grid">
        <div>
          <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" class="detail-img" />
        </div>
        <div>
          <span class="product-brand">${escapeHtml(p.brand)} · SKU: ${escapeHtml(p.sku)}</span>
          <h1 style="margin:6px 0 10px; font-size:26px; line-height:1.25;">${escapeHtml(p.name)}</h1>
          <div style="display:flex; gap:14px; align-items:center; font-size:13.5px; color:var(--text-secondary);">
            <span class="rating-star">★ ${p.rating.toFixed(1)} (${p.reviewCount} đánh giá)</span>
            <span>·</span>
            <span style="color:${p.stock > 0 ? 'var(--accent-emerald)' : 'var(--accent-danger)'}; font-weight:700;">
              ${p.stock > 0 ? `Còn ${p.stock} máy sẵn kho` : 'Tạm hết hàng'}
            </span>
          </div>

          <div class="detail-price-box">
            <span class="price-current">${formatVND(p.price)}</span>
            ${p.originalPrice > p.price ? `<span class="price-old">${formatVND(p.originalPrice)}</span>` : ''}
            ${p.discountPercent > 0 ? `<span class="status-pill status-CANCELLED">Tiết kiệm ${p.discountPercent}%</span>` : ''}
          </div>

          <p style="color:var(--text-secondary); margin:0 0 18px;">${escapeHtml(p.description)}</p>

          <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap; margin-bottom:20px;">
            <div class="qty-control" aria-label="Chọn số lượng">
              <button type="button" id="qty-minus" aria-label="Giảm số lượng">−</button>
              <span id="qty-value">1</span>
              <button type="button" id="qty-plus" aria-label="Tăng số lượng">+</button>
            </div>
            <button type="button" class="btn btn-primary" id="detail-add-cart" ${p.stock <= 0 ? 'disabled' : ''}>Thêm vào giỏ hàng</button>
            <button type="button" class="btn btn-outline" id="detail-buy-now" ${p.stock <= 0 ? 'disabled' : ''}>Mua ngay</button>
          </div>

          <h3 style="margin:18px 0 8px; font-size:16px;">Thông số kỹ thuật chi tiết</h3>
          <table class="specs-table">
            <tbody>
              <tr><th>Vi xử lý (CPU)</th><td>${escapeHtml(p.specs.cpu)}</td></tr>
              <tr><th>Bộ nhớ RAM</th><td>${escapeHtml(p.specs.ram)}</td></tr>
              <tr><th>Ổ cứng lưu trữ</th><td>${escapeHtml(p.specs.storage)}</td></tr>
              <tr><th>Card đồ họa (GPU)</th><td>${escapeHtml(p.specs.gpu)}</td></tr>
              <tr><th>Màn hình</th><td>${escapeHtml(p.specs.screen)}</td></tr>
              <tr><th>Pin & Trọng lượng</th><td>${escapeHtml(p.specs.battery)} · ${escapeHtml(p.specs.weight)}</td></tr>
              <tr><th>Hệ điều hành</th><td>${escapeHtml(p.specs.os)}</td></tr>
              <tr><th>Bảo hành</th><td>Chính hãng ${p.specs.warrantyMonths} tháng</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel" style="margin-bottom:28px;">
        <h2 style="margin:0 0 14px; font-size:19px;">Đánh giá từ khách hàng (${reviews.length})</h2>
        ${reviews.length === 0 ? '<p style="color:var(--text-muted);">Chưa có đánh giá nào cho sản phẩm này.</p>' : reviews.map((r) => `
          <div style="padding:12px 0; border-bottom:1px solid var(--border-default);">
            <div style="display:flex; justify-content:space-between; font-size:13.5px;">
              <strong>${escapeHtml(r.authorName)}</strong>
              <span class="rating-star">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            <p style="margin:6px 0 0; color:var(--text-secondary); font-size:14px;">${escapeHtml(r.comment)}</p>
          </div>
        `).join('')}
        ${state.user ? `
          <form id="review-form" style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <select id="rev-rating" style="padding:9px; border:1px solid var(--border-strong); border-radius:6px;">
              <option value="5">5 sao - Rất hài lòng</option>
              <option value="4">4 sao - Tốt</option>
              <option value="3">3 sao - Bình thường</option>
            </select>
            <input id="rev-comment" required minlength="5" placeholder="Chia sẻ trải nghiệm thực tế của bạn..." style="flex:1; min-width:220px; padding:9px 12px; border:1px solid var(--border-strong); border-radius:6px;" />
            <button type="submit" class="btn btn-primary btn-sm">Gửi đánh giá</button>
          </form>
        ` : ''}
      </section>

      ${related.length > 0 ? `
        <section>
          <div class="section-head"><h2>Laptop cùng phân khúc</h2></div>
          <div class="product-grid">${related.map(productCardHtml).join('')}</div>
        </section>
      ` : ''}
    </div>
  `;

  document.getElementById('qty-minus').addEventListener('click', () => {
    if (selectedQty > 1) { selectedQty -= 1; document.getElementById('qty-value').textContent = selectedQty; }
  });
  document.getElementById('qty-plus').addEventListener('click', () => {
    if (selectedQty < p.stock) { selectedQty += 1; document.getElementById('qty-value').textContent = selectedQty; }
  });
  document.getElementById('detail-add-cart').addEventListener('click', () => handleAddToCart(p.id, selectedQty));
  document.getElementById('detail-buy-now').addEventListener('click', async () => {
    await handleAddToCart(p.id, selectedQty);
    if (state.user) location.hash = '#cart';
  });

  const revForm = document.getElementById('review-form');
  if (revForm) {
    revForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api(`/api/products/${p.id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({
            rating: Number(document.getElementById('rev-rating').value),
            comment: document.getElementById('rev-comment').value.trim(),
          }),
        });
        showToast('Cảm ơn bạn đã gửi đánh giá!');
        renderRoute();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }
}

async function renderCart(root) {
  if (!state.user) {
    root.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Đăng nhập để xem giỏ hàng & đặt mua Laptop</h3>
          <p>Bạn có thể dùng tài khoản demo <code>khachhang@khtlaptop.vn</code> / <code>User@123456</code>.</p>
          <button type="button" class="btn btn-primary" id="cart-login-cta">Đăng nhập ngay</button>
        </div>
      </div>
    `;
    document.getElementById('cart-login-cta').onclick = () => openModal('auth-modal');
    return;
  }

  state.cart = await api('/api/cart');
  updateHeaderUI();

  if (state.cart.items.length === 0) {
    root.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Giỏ hàng của bạn đang trống</h3>
          <p>Hãy chọn chiếc laptop phù hợp từ danh mục 16+ sản phẩm chính hãng của KHT Laptop.</p>
          <a href="#products" class="btn btn-primary">Tiếp tục mua sắm</a>
        </div>
      </div>
    `;
    return;
  }

  const s = state.cart.summary;
  root.innerHTML = `
    <div class="container">
      <h1 style="margin:0 0 20px; font-size:24px;">Giỏ hàng & Đặt hàng (${s.totalQuantity} sản phẩm)</h1>
      <div class="cart-layout">
        <div class="panel">
          ${state.cart.items.map((item) => `
            <div class="cart-item">
              <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" style="border-radius:8px; border:1px solid var(--border-default);" />
              <div>
                <a href="#product/${item.productId}" style="font-weight:700; font-size:15px;">${escapeHtml(item.name)}</a>
                <div style="font-size:12.5px; color:var(--text-muted); margin:4px 0;">${escapeHtml(item.cpu)} · ${escapeHtml(item.ram)} · ${escapeHtml(item.storage)}</div>
                <div style="color:var(--accent-danger); font-weight:700;">${formatVND(item.price)}</div>
              </div>
              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
                <div class="qty-control">
                  <button type="button" data-cart-qty="${item.productId}" data-next="${item.quantity - 1}">−</button>
                  <span>${item.quantity}</span>
                  <button type="button" data-cart-qty="${item.productId}" data-next="${item.quantity + 1}">+</button>
                </div>
                <button type="button" class="chip-btn" data-cart-remove="${item.productId}">Xóa</button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel">
          <h2 style="margin:0 0 14px; font-size:18px;">Thông tin giao hàng & Thanh toán</h2>
          <form id="checkout-form" class="form-stack">
            <div class="field">
              <label for="co-name">Họ tên người nhận *</label>
              <input id="co-name" required value="${escapeHtml(state.user.fullName)}" />
            </div>
            <div class="field">
              <label for="co-phone">Số điện thoại *</label>
              <input id="co-phone" required value="${escapeHtml(state.user.phone || '0912345678')}" />
            </div>
            <div class="field">
              <label for="co-address">Địa chỉ nhận hàng *</label>
              <input id="co-address" required value="${escapeHtml(state.user.address || '475A Điện Biên Phủ, Bình Thạnh, TP.HCM')}" />
            </div>
            <div class="field">
              <label for="co-payment">Phương thức thanh toán</label>
              <select id="co-payment">
                <option value="COD">Thanh toán khi nhận hàng (COD)</option>
                <option value="BANK_TRANSFER">Chuyển khoản ngân hàng QR</option>
                <option value="VNPAY_SANDBOX">Cổng VNPay (Môi trường thử nghiệm)</option>
              </select>
            </div>
            <div class="field">
              <label for="co-note">Ghi chú đơn hàng</label>
              <input id="co-note" placeholder="VD: Giao giờ hành chính, cài sẵn VS Code..." />
            </div>
            <div style="border-top:1px solid var(--border-default); padding-top:12px;">
              <div class="summary-row"><span>Tạm tính</span><strong>${formatVND(s.subtotal)}</strong></div>
              <div class="summary-row"><span>Phí vận chuyển</span><strong>${s.shippingFee === 0 ? 'Miễn phí' : formatVND(s.shippingFee)}</strong></div>
              <div class="summary-row summary-total"><span>Tổng thanh toán</span><span>${formatVND(s.totalAmount)}</span></div>
            </div>
            <button type="submit" class="btn btn-primary btn-block">Xác nhận đặt hàng</button>
          </form>
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-cart-qty]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        state.cart = await api(`/api/cart/items/${btn.dataset.cartQty}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity: Number(btn.dataset.next) }),
        });
        renderCart(root);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  root.querySelectorAll('[data-cart-remove]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        state.cart = await api(`/api/cart/items/${btn.dataset.cartRemove}`, { method: 'DELETE' });
        renderCart(root);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  const checkoutKey = `order-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { data: order } = await api('/api/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': checkoutKey },
        body: JSON.stringify({
          customerName: document.getElementById('co-name').value.trim(),
          customerPhone: document.getElementById('co-phone').value.trim(),
          shippingAddress: document.getElementById('co-address').value.trim(),
          paymentMethod: document.getElementById('co-payment').value,
          note: document.getElementById('co-note').value.trim(),
        }),
      });
      state.cart = { items: [], summary: { itemCount: 0, totalQuantity: 0, subtotal: 0, shippingFee: 0, totalAmount: 0 } };
      updateHeaderUI();
      showToast(`Đặt hàng thành công! Mã đơn: ${order.orderCode}`);
      location.hash = '#account';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function renderAccount(root) {
  if (!state.user) {
    openModal('auth-modal');
    location.hash = '#home';
    return;
  }
  const { data: orders } = await api('/api/orders');
  root.innerHTML = `
    <div class="container">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h1 style="margin:0; font-size:24px;">Tài khoản của tôi</h1>
          <p style="margin:4px 0 0; color:var(--text-muted);">${escapeHtml(state.user.email)} · Vai trò: <strong>${state.user.role.toUpperCase()}</strong></p>
        </div>
        <div style="display:flex; gap:10px;">
          ${state.user.role === 'admin' ? '<a href="#admin" class="btn btn-primary btn-sm">Mở Admin Dashboard</a>' : ''}
          <button type="button" class="btn btn-outline btn-sm" id="logout-btn">Đăng xuất</button>
        </div>
      </div>

      <div class="cart-layout">
        <div class="panel">
          <h2 style="margin:0 0 14px; font-size:18px;">Lịch sử đơn hàng (${orders.length})</h2>
          ${orders.length === 0 ? '<p style="color:var(--text-muted);">Bạn chưa có đơn hàng nào.</p>' : orders.map((o) => `
            <div style="border:1px solid var(--border-default); border-radius:10px; padding:14px; margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <strong>Mã đơn: ${escapeHtml(o.orderCode)}</strong>
                <span class="status-pill status-${o.status}">${STATUS_LABELS[o.status] || o.status}</span>
              </div>
              <div style="font-size:12.5px; color:var(--text-muted); margin:4px 0 10px;">
                Ngày đặt: ${escapeHtml(o.createdAt)} · Thanh toán: ${escapeHtml(o.paymentMethod)}
              </div>
              ${o.items.map((it) => `
                <div style="display:flex; justify-content:space-between; font-size:13.5px; padding:3px 0;">
                  <span>${escapeHtml(it.productName)} × ${it.quantity}</span>
                  <strong>${formatVND(it.lineTotal)}</strong>
                </div>
              `).join('')}
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; padding-top:10px; border-top:1px solid var(--border-default);">
                <strong style="color:var(--accent-danger);">Tổng: ${formatVND(o.totalAmount)}</strong>
                ${o.status === 'PENDING' ? `<button type="button" class="btn btn-outline btn-sm" data-cancel-order="${o.id}">Hủy đơn</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="panel">
          <h2 style="margin:0 0 14px; font-size:18px;">Thông tin cá nhân</h2>
          <form id="profile-form" class="form-stack">
            <div class="field">
              <label for="pf-name">Họ và tên</label>
              <input id="pf-name" required value="${escapeHtml(state.user.fullName)}" />
            </div>
            <div class="field">
              <label for="pf-phone">Số điện thoại</label>
              <input id="pf-phone" value="${escapeHtml(state.user.phone || '')}" />
            </div>
            <div class="field">
              <label for="pf-address">Địa chỉ mặc định</label>
              <input id="pf-address" value="${escapeHtml(state.user.address || '')}" />
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Cập nhật thông tin</button>
          </form>
        </div>
      </div>
    </div>
  `;

  document.getElementById('logout-btn').addEventListener('click', () => {
    state.token = '';
    localStorage.removeItem('kht_token');
    state.user = null;
    state.cart = { items: [], summary: { itemCount: 0, totalQuantity: 0, subtotal: 0, shippingFee: 0, totalAmount: 0 } };
    updateHeaderUI();
    showToast('Đã đăng xuất thành công');
    location.hash = '#home';
  });

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { user } = await api('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: document.getElementById('pf-name').value.trim(),
          phone: document.getElementById('pf-phone').value.trim(),
          address: document.getElementById('pf-address').value.trim(),
        }),
      });
      state.user = user;
      updateHeaderUI();
      showToast('Đã cập nhật hồ sơ cá nhân');
    } catch (err) { showToast(err.message, 'error'); }
  });

  root.querySelectorAll('[data-cancel-order]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/orders/${btn.dataset.cancelOrder}/cancel`, { method: 'PATCH' });
        showToast('Đã hủy đơn hàng và hoàn tồn kho');
        renderAccount(root);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });
}

async function renderAdmin(root) {
  if (!state.user || state.user.role !== 'admin') {
    root.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Khu vực dành riêng cho Quản trị viên (Admin)</h3>
          <p>Vui lòng đăng nhập tài khoản quản trị <code>admin@khtlaptop.vn</code> / <code>Admin@123456</code>.</p>
          <button type="button" class="btn btn-primary" id="admin-login-btn">Đăng nhập Admin</button>
        </div>
      </div>
    `;
    document.getElementById('admin-login-btn').onclick = () => openModal('auth-modal');
    return;
  }

  const [{ data: stats }, { data: products }, { data: orders }, { data: users }] = await Promise.all([
    api('/api/admin/stats'),
    api('/api/products?pageSize=50'),
    api('/api/admin/orders'),
    api('/api/admin/users'),
  ]);

  root.innerHTML = `
    <div class="container">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px;">
        <div>
          <h1 style="margin:0; font-size:24px;">Admin Dashboard — Quản Trị Hệ Thống</h1>
          <p style="margin:4px 0 0; color:var(--text-muted);">Quản lý kho sản phẩm laptop, xử lý đơn hàng và theo dõi doanh thu thời gian thực</p>
        </div>
        <button type="button" class="btn btn-primary" id="open-add-product-btn">+ Thêm Laptop mới</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><span>Tổng doanh thu (trừ đơn hủy)</span><strong style="color:var(--brand-primary);">${formatVND(stats.totalRevenue)}</strong></div>
        <div class="kpi-card"><span>Tổng đơn hàng (${stats.pendingOrders} chờ xử lý)</span><strong>${stats.totalOrders}</strong></div>
        <div class="kpi-card"><span>Sản phẩm (${stats.totalStock} máy tồn kho)</span><strong>${stats.totalProducts}</strong></div>
        <div class="kpi-card"><span>Khách hàng đăng ký</span><strong>${stats.totalCustomers}</strong></div>
      </div>

      <div style="display:flex; gap:10px; margin-bottom:16px; flex-wrap:wrap;">
        <button type="button" class="btn btn-sm ${state.adminTab === 'products' ? 'btn-primary' : 'btn-outline'}" data-admin-tab="products">Sản phẩm (${products.length})</button>
        <button type="button" class="btn btn-sm ${state.adminTab === 'orders' ? 'btn-primary' : 'btn-outline'}" data-admin-tab="orders">Đơn hàng (${orders.length})</button>
        <button type="button" class="btn btn-sm ${state.adminTab === 'users' ? 'btn-primary' : 'btn-outline'}" data-admin-tab="users">Người dùng (${users.length})</button>
      </div>

      <div class="panel">
        ${state.adminTab === 'products' ? `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>SKU</th><th>Tên Laptop</th><th>Hãng</th><th>Giá bán</th><th>Tồn kho</th><th>Thao tác</th></tr>
              </thead>
              <tbody>
                ${products.map((p) => `
                  <tr>
                    <td><code>${escapeHtml(p.sku)}</code></td>
                    <td><strong>${escapeHtml(p.name)}</strong><div style="font-size:12px; color:var(--text-muted);">${escapeHtml(p.specs.cpu)} · ${escapeHtml(p.specs.ram)}</div></td>
                    <td>${escapeHtml(p.brand)}</td>
                    <td style="font-weight:700; color:var(--accent-danger);">${formatVND(p.price)}</td>
                    <td>${p.stock}</td>
                    <td style="white-space:nowrap;">
                      <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${p.id}">Sửa</button>
                      <button type="button" class="btn btn-danger btn-sm" data-del-prod="${p.id}">Xóa</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : state.adminTab === 'orders' ? `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th>Cập nhật</th></tr>
              </thead>
              <tbody>
                ${orders.map((o) => `
                  <tr>
                    <td><strong>${escapeHtml(o.orderCode)}</strong><div style="font-size:12px; color:var(--text-muted);">${escapeHtml(o.createdAt)}</div></td>
                    <td>${escapeHtml(o.customerName)}<div style="font-size:12px; color:var(--text-muted);">${escapeHtml(o.customerPhone)}</div></td>
                    <td style="font-weight:700;">${formatVND(o.totalAmount)}</td>
                    <td>${escapeHtml(o.paymentMethod)}</td>
                    <td><span class="status-pill status-${o.status}">${STATUS_LABELS[o.status]}</span></td>
                    <td>
                      <select data-order-status="${o.id}" style="padding:6px; border:1px solid var(--border-strong); border-radius:6px;">
                        ${Object.entries(STATUS_LABELS).map(([k, lbl]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                      </select>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Họ tên</th><th>Email</th><th>SĐT</th><th>Vai trò</th><th>Ngày tạo</th></tr></thead>
              <tbody>
                ${users.map((u) => `
                  <tr>
                    <td>#${u.id}</td>
                    <td><strong>${escapeHtml(u.fullName)}</strong></td>
                    <td>${escapeHtml(u.email)}</td>
                    <td>${escapeHtml(u.phone || '-')}</td>
                    <td><span class="status-pill ${u.role === 'admin' ? 'status-CONFIRMED' : 'status-DELIVERED'}">${u.role.toUpperCase()}</span></td>
                    <td>${escapeHtml(u.createdAt)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>
  `;

  root.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.adminTab = btn.dataset.adminTab;
      renderAdmin(root);
    });
  });

  document.getElementById('open-add-product-btn').addEventListener('click', () => openProductModal(null));

  root.querySelectorAll('[data-edit-prod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = products.find((item) => item.id === Number(btn.dataset.editProd));
      if (target) openProductModal(target);
    });
  });

  root.querySelectorAll('[data-del-prod]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/admin/products/${btn.dataset.delProd}`, { method: 'DELETE' });
        showToast('Đã xóa sản phẩm laptop');
        renderAdmin(root);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });

  root.querySelectorAll('[data-order-status]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api(`/api/admin/orders/${sel.dataset.orderStatus}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value }),
        });
        showToast('Đã cập nhật trạng thái đơn hàng');
        renderAdmin(root);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });
}

function openProductModal(product) {
  const catSel = document.getElementById('prod-category');
  catSel.innerHTML = state.categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  document.getElementById('product-modal-title').textContent = product ? 'Cập nhật sản phẩm Laptop' : 'Thêm sản phẩm Laptop mới';
  document.getElementById('prod-id').value = product ? product.id : '';
  document.getElementById('prod-name').value = product ? product.name : '';
  document.getElementById('prod-sku').value = product ? product.sku : '';
  document.getElementById('prod-brand').value = product ? product.brand : 'ASUS';
  document.getElementById('prod-category').value = product ? product.categoryId : (state.categories[0]?.id || 1);
  document.getElementById('prod-stock').value = product ? product.stock : 10;
  document.getElementById('prod-price').value = product ? product.price : 24990000;
  document.getElementById('prod-original-price').value = product ? product.originalPrice : 26990000;
  document.getElementById('prod-cpu').value = product ? product.specs.cpu : '';
  document.getElementById('prod-ram').value = product ? product.specs.ram : '16GB DDR5';
  document.getElementById('prod-storage').value = product ? product.specs.storage : '512GB SSD NVMe';
  document.getElementById('prod-gpu').value = product ? product.specs.gpu : '';
  document.getElementById('prod-screen').value = product ? product.specs.screen : '14" FHD+ IPS';
  document.getElementById('prod-badge').value = product ? product.badge : 'Mới';
  document.getElementById('prod-description').value = product ? product.description : '';
  document.getElementById('prod-featured').checked = product ? product.isFeatured : false;
  openModal('product-modal');
}

/* ==================== ROUTER & GLOBAL EVENTS ==================== */

async function renderRoute() {
  const root = document.getElementById('main-content');
  const rawHash = (location.hash || '#home').slice(1);
  const [routePart, queryStr = ''] = rawHash.split('?');

  document.querySelectorAll('.nav-link').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === routePart.split('/')[0]);
  });

  try {
    if (routePart.startsWith('product/')) {
      await renderProductDetail(root, routePart.slice('product/'.length));
    } else if (routePart === 'products') {
      await renderProducts(root, queryStr);
    } else if (routePart === 'cart') {
      await renderCart(root);
    } else if (routePart === 'account') {
      await renderAccount(root);
    } else if (routePart === 'admin') {
      await renderAdmin(root);
    } else {
      await renderHome(root);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch (err) {
    root.innerHTML = `<div class="container"><div class="empty-state"><h3>Đã xảy ra lỗi tải trang</h3><p>${escapeHtml(err.message)}</p><a href="#home" class="btn btn-primary btn-sm">Về trang chủ</a></div></div>`;
  }
}

function initEvents() {
  document.addEventListener('click', (e) => {
    const closeId = e.target.closest('[data-close-modal]')?.dataset.closeModal;
    if (closeId) closeModal(closeId);

    const addCartBtn = e.target.closest('[data-add-cart]');
    if (addCartBtn) handleAddToCart(addCartBtn.dataset.addCart, 1);
  });

  document.getElementById('global-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('global-search-input').value.trim();
    location.hash = q ? `#products?search=${encodeURIComponent(q)}` : '#products';
  });

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.authTab;
      document.querySelectorAll('[data-auth-tab]').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
      document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
      document.getElementById('auth-modal-title').textContent = tab === 'login' ? 'Đăng nhập tài khoản' : 'Đăng ký tài khoản mới';
    });
  });

  document.getElementById('fill-customer-btn').addEventListener('click', () => {
    document.getElementById('login-email').value = 'khachhang@khtlaptop.vn';
    document.getElementById('login-password').value = 'User@123456';
  });
  document.getElementById('fill-admin-btn').addEventListener('click', () => {
    document.getElementById('login-email').value = 'admin@khtlaptop.vn';
    document.getElementById('login-password').value = 'Admin@123456';
  });

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { token, user } = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value,
        }),
      });
      state.token = token;
      localStorage.setItem('kht_token', token);
      state.user = user;
      state.cart = await api('/api/cart');
      updateHeaderUI();
      closeModal('auth-modal');
      showToast(`Chào mừng ${user.fullName}!`);
      renderRoute();
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { token, user } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          phone: document.getElementById('reg-phone').value.trim(),
          password: document.getElementById('reg-password').value,
        }),
      });
      state.token = token;
      localStorage.setItem('kht_token', token);
      state.user = user;
      state.cart = await api('/api/cart');
      updateHeaderUI();
      closeModal('auth-modal');
      showToast('Đăng ký tài khoản thành công!');
      renderRoute();
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.getElementById('admin-product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('prod-id').value;
    const payload = {
      name: document.getElementById('prod-name').value.trim(),
      sku: document.getElementById('prod-sku').value.trim() || undefined,
      brand: document.getElementById('prod-brand').value,
      categoryId: Number(document.getElementById('prod-category').value),
      stock: Number(document.getElementById('prod-stock').value),
      price: Number(document.getElementById('prod-price').value),
      originalPrice: Number(document.getElementById('prod-original-price').value) || Number(document.getElementById('prod-price').value),
      cpu: document.getElementById('prod-cpu').value.trim(),
      ram: document.getElementById('prod-ram').value.trim(),
      storage: document.getElementById('prod-storage').value.trim(),
      gpu: document.getElementById('prod-gpu').value.trim(),
      screen: document.getElementById('prod-screen').value.trim(),
      badge: document.getElementById('prod-badge').value.trim(),
      description: document.getElementById('prod-description').value.trim(),
      isFeatured: document.getElementById('prod-featured').checked,
    };
    try {
      if (id) {
        await api(`/api/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Đã cập nhật thông tin laptop');
      } else {
        await api('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Đã thêm laptop mới vào kho');
      }
      closeModal('product-modal');
      await loadMeta();
      renderRoute();
    } catch (err) { showToast(err.message, 'error'); }
  });

  window.addEventListener('hashchange', renderRoute);
}

(async function bootstrap() {
  initEvents();
  await Promise.all([loadMeta(), refreshSession()]);
  await renderRoute();
})();
