const crypto = require('node:crypto');
const { createDatabase } = require('./database');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const CATEGORIES = [
  { name: 'Laptop Gaming', slug: 'gaming', description: 'Hiệu năng cao, card đồ họa rời RTX cho game thủ & lập trình đồ họa' },
  { name: 'Laptop Văn Phòng', slug: 'van-phong', description: 'Bền bỉ, pin trâu, tối ưu cho học tập, văn phòng và lập trình' },
  { name: 'Laptop Mỏng Nhẹ', slug: 'mong-nhe', description: 'Ultrabook cao cấp dưới 1.4kg, thiết kế nhôm nguyên khối di động' },
  { name: 'Laptop Đồ Họa - Kỹ Thuật', slug: 'do-hoa', description: 'Màn hình chuẩn màu 100% sRGB/DCI-P3, xử lý render & thiết kế chuyên sâu' },
  { name: 'MacBook & Workstation', slug: 'macbook', description: 'Hệ sinh thái Apple Silicon tối ưu pin và hiệu suất ổn định' },
];

const PRODUCTS = [
  {
    sku: 'KHT-MBP14-M4',
    name: 'Apple MacBook Pro 14 M4 16GB/512GB',
    slug: 'apple-macbook-pro-14-m4',
    brand: 'Apple',
    categorySlug: 'macbook',
    price: 39990000,
    originalPrice: 42990000,
    stock: 14,
    cpu: 'Apple M4 10-core',
    ram: '16GB Unified',
    storage: '512GB SSD NVMe',
    gpu: 'Apple GPU 10-core',
    screen: '14.2" Liquid Retina XDR 120Hz',
    battery: '72.4Wh (tới 22 giờ)',
    weight: '1.55 kg',
    os: 'macOS Sequoia',
    imageUrl: '/assets/laptops/macbook-pro.jpg',
    badge: 'Bán chạy',
    isFeatured: 1,
    rating: 4.9,
    reviewCount: 42,
    description: 'MacBook Pro 14 inch chip Apple M4 mang lại hiệu năng đột phá cho lập trình viên, dựng phim 4K và thiết kế đồ họa với màn hình Mini-LED 120Hz siêu nét.',
  },
  {
    sku: 'KHT-MBA13-M3',
    name: 'Apple MacBook Air 13 M3 16GB/256GB',
    slug: 'apple-macbook-air-13-m3',
    brand: 'Apple',
    categorySlug: 'mong-nhe',
    price: 27490000,
    originalPrice: 29990000,
    stock: 22,
    cpu: 'Apple M3 8-core',
    ram: '16GB Unified',
    storage: '256GB SSD',
    gpu: 'Apple GPU 8-core',
    screen: '13.6" Liquid Retina 500 nits',
    battery: '52.6Wh (tới 18 giờ)',
    weight: '1.24 kg',
    os: 'macOS Sequoia',
    imageUrl: '/assets/laptops/macbook-air.jpg',
    badge: 'Giảm 8%',
    isFeatured: 1,
    rating: 4.9,
    reviewCount: 68,
    description: 'Thiết kế siêu mỏng 11.3mm không quạt tản nhiệt êm ái tuyệt đối, thời lượng pin cả ngày dài phù hợp sinh viên CNTT và nhân viên văn phòng.',
  },
  {
    sku: 'KHT-ASUS-ROG16',
    name: 'ASUS ROG Strix G16 i7-13650HX RTX 4060',
    slug: 'asus-rog-strix-g16-rtx4060',
    brand: 'ASUS',
    categorySlug: 'gaming',
    price: 34990000,
    originalPrice: 38490000,
    stock: 9,
    cpu: 'Intel Core i7-13650HX (14 nhân)',
    ram: '16GB DDR5 4800MHz',
    storage: '1TB SSD PCIe Gen 4',
    gpu: 'NVIDIA GeForce RTX 4060 8GB',
    screen: '16" FHD+ 165Hz 100% sRGB',
    battery: '90Wh',
    weight: '2.50 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/rog-strix.jpg',
    badge: 'Hot Gaming',
    isFeatured: 1,
    rating: 4.8,
    reviewCount: 35,
    description: 'Chiến mượt mọi tựa game AAA và mô hình AI cục bộ với tản nhiệt 3 quạt Tri-Fan, keo kim loại lỏng và GPU RTX 4060 TGP 140W.',
  },
  {
    sku: 'KHT-DELL-XPS13',
    name: 'Dell XPS 13 9340 Core Ultra 7 155H',
    slug: 'dell-xps-13-9340-ultra-7',
    brand: 'Dell',
    categorySlug: 'mong-nhe',
    price: 41990000,
    originalPrice: 44990000,
    stock: 7,
    cpu: 'Intel Core Ultra 7 155H (AI NPU)',
    ram: '16GB LPDDR5X 7467MHz',
    storage: '1TB SSD NVMe',
    gpu: 'Intel Arc Graphics',
    screen: '13.4" 3K OLED Touch 100% DCI-P3',
    battery: '55Wh',
    weight: '1.19 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/dell-xps.jpg',
    badge: 'Cao cấp',
    isFeatured: 1,
    rating: 4.9,
    reviewCount: 19,
    description: 'Khung nhôm CNC nguyên khối siêu nhẹ chỉ 1.19kg, viền InfinityEdge tràn màn hình OLED 3K và tích hợp nhân AI xử lý tác vụ thông minh.',
  },
  {
    sku: 'KHT-LEN-LEGION5',
    name: 'Lenovo Legion Slim 5 Ryzen 7 8845HS RTX 4060',
    slug: 'lenovo-legion-slim-5-r7',
    brand: 'Lenovo',
    categorySlug: 'gaming',
    price: 33490000,
    originalPrice: 36990000,
    stock: 11,
    cpu: 'AMD Ryzen 7 8845HS (8 nhân 16 luồng)',
    ram: '16GB DDR5 5600MHz',
    storage: '512GB SSD Gen 4',
    gpu: 'NVIDIA GeForce RTX 4060 8GB',
    screen: '16" WQXGA 2.5K 165Hz 100% sRGB',
    battery: '80Wh',
    weight: '2.30 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/legion-5.jpg',
    badge: 'Đáng mua',
    isFeatured: 1,
    rating: 4.9,
    reviewCount: 29,
    description: 'Cân bằng hoàn hảo giữa ngoại hình tối giản thanh lịch và sức mạnh gaming/render 3D với màn hình 2.5K sắc nét chuẩn màu.',
  },
  {
    sku: 'KHT-LEN-TPX1',
    name: 'Lenovo ThinkPad X1 Carbon Gen 12 Ultra 7',
    slug: 'lenovo-thinkpad-x1-carbon-gen12',
    brand: 'Lenovo',
    categorySlug: 'van-phong',
    price: 45990000,
    originalPrice: 48990000,
    stock: 6,
    cpu: 'Intel Core Ultra 7 155U',
    ram: '32GB LPDDR5X',
    storage: '1TB SSD Gen 4',
    gpu: 'Intel Graphics',
    screen: '14" 2.8K OLED Anti-Glare 120Hz',
    battery: '57Wh',
    weight: '1.09 kg',
    os: 'Windows 11 Pro',
    imageUrl: '/assets/laptops/thinkpad-x1.jpg',
    badge: 'Doanh nhân',
    isFeatured: 1,
    rating: 5.0,
    reviewCount: 15,
    description: 'Biểu tượng độ bền chuẩn quân đội MIL-STD-810H, vỏ sợi carbon siêu nhẹ 1.09kg cùng bàn phím hành trình sâu tốt nhất thế giới cho lập trình.',
  },
  {
    sku: 'KHT-ASUS-ZEN14',
    name: 'ASUS Zenbook 14 OLED UX3405 Ultra 5',
    slug: 'asus-zenbook-14-oled-ux3405',
    brand: 'ASUS',
    categorySlug: 'mong-nhe',
    price: 25990000,
    originalPrice: 28990000,
    stock: 18,
    cpu: 'Intel Core Ultra 5 125H',
    ram: '16GB LPDDR5X',
    storage: '512GB SSD Gen 4',
    gpu: 'Intel Arc Graphics',
    screen: '14" 3K OLED 120Hz 100% DCI-P3',
    battery: '75Wh',
    weight: '1.20 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/zenbook-14.jpg',
    badge: 'Giảm 10%',
    isFeatured: 1,
    rating: 4.8,
    reviewCount: 31,
    description: 'Màn hình Lumina OLED 3K 120Hz rực rỡ, pin 75Wh bền bỉ cả ngày cùng trọng lượng chỉ 1.2kg cho người di chuyển liên tục.',
  },
  {
    sku: 'KHT-HP-VICTUS16',
    name: 'HP Victus 16 i5-13500H RTX 4050',
    slug: 'hp-victus-16-rtx4050',
    brand: 'HP',
    categorySlug: 'gaming',
    price: 22990000,
    originalPrice: 25990000,
    stock: 16,
    cpu: 'Intel Core i5-13500H (12 nhân)',
    ram: '16GB DDR5',
    storage: '512GB SSD NVMe',
    gpu: 'NVIDIA GeForce RTX 4050 6GB',
    screen: '16.1" FHD IPS 144Hz',
    battery: '70Wh',
    weight: '2.31 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/hp-victus.jpg',
    badge: 'Sinh viên',
    isFeatured: 1,
    rating: 4.7,
    reviewCount: 44,
    description: 'Lựa chọn gaming & đồ họa tầm trung tối ưu ngân sách cho sinh viên kỹ thuật, thiết kế lịch lãm dễ mang lên giảng đường.',
  },
  {
    sku: 'KHT-ACER-NITRO5',
    name: 'Acer Nitro V 15 ANV15 i5-13420H RTX 3050',
    slug: 'acer-nitro-v-15-rtx3050',
    brand: 'Acer',
    categorySlug: 'gaming',
    price: 18990000,
    originalPrice: 21490000,
    stock: 25,
    cpu: 'Intel Core i5-13420H',
    ram: '16GB DDR5',
    storage: '512GB SSD Gen 4',
    gpu: 'NVIDIA GeForce RTX 3050 6GB',
    screen: '15.6" FHD IPS 144Hz',
    battery: '57Wh',
    weight: '2.10 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/acer-nitro.jpg',
    badge: 'Giá tốt',
    isFeatured: 0,
    rating: 4.6,
    reviewCount: 51,
    description: 'Chiếc laptop gaming quốc dân dưới 19 triệu đồng với RAM DDR5 16GB sẵn sàng cho lập trình, chỉnh sửa video và chơi eSports mượt mà.',
  },
  {
    sku: 'KHT-DELL-INSP15',
    name: 'Dell Inspiron 15 3530 Core i5-1335U',
    slug: 'dell-inspiron-15-3530-i5',
    brand: 'Dell',
    categorySlug: 'van-phong',
    price: 15490000,
    originalPrice: 17290000,
    stock: 30,
    cpu: 'Intel Core i5-1335U (10 nhân)',
    ram: '16GB DDR4',
    storage: '512GB SSD NVMe',
    gpu: 'Intel Iris Xe Graphics',
    screen: '15.6" FHD 120Hz WVA',
    battery: '41Wh',
    weight: '1.65 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/dell-inspiron.jpg',
    badge: 'Phổ thông',
    isFeatured: 0,
    rating: 4.7,
    reviewCount: 39,
    description: 'Bền bỉ, màn hình lớn 15.6 inch tần số quét 120Hz mượt mà kèm cụm phím số riêng biệt tiện lợi cho kế toán và sinh viên.',
  },
  {
    sku: 'KHT-HP-PAV15',
    name: 'HP Pavilion 15 eg3093TU Core i5-1335U',
    slug: 'hp-pavilion-15-i5-1335u',
    brand: 'HP',
    categorySlug: 'van-phong',
    price: 16890000,
    originalPrice: 18990000,
    stock: 19,
    cpu: 'Intel Core i5-1335U',
    ram: '16GB DDR4',
    storage: '512GB SSD NVMe',
    gpu: 'Intel Iris Xe Graphics',
    screen: '15.6" FHD IPS Anti-Glare',
    battery: '41Wh',
    weight: '1.74 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/hp-pavilion.jpg',
    badge: '',
    isFeatured: 0,
    rating: 4.7,
    reviewCount: 27,
    description: 'Vỏ kim loại màu bạc thanh lịch, loa B&O sống động cùng hiệu năng ổn định cho làm việc nhóm, lập trình web và thuyết trình.',
  },
  {
    sku: 'KHT-MSI-CREATOR16',
    name: 'MSI Creator Z16 HX Studio i7-13700HX RTX 4060',
    slug: 'msi-creator-z16-hx-studio',
    brand: 'MSI',
    categorySlug: 'do-hoa',
    price: 43990000,
    originalPrice: 47990000,
    stock: 5,
    cpu: 'Intel Core i7-13700HX (16 nhân)',
    ram: '32GB DDR5',
    storage: '1TB SSD Gen 4',
    gpu: 'NVIDIA RTX 4060 Studio 8GB',
    screen: '16" QHD+ 120Hz 100% DCI-P3 Touch',
    battery: '90Wh',
    weight: '2.35 kg',
    os: 'Windows 11 Pro',
    imageUrl: '/assets/laptops/msi-creator.jpg',
    badge: 'Đồ họa Pro',
    isFeatured: 0,
    rating: 4.9,
    reviewCount: 12,
    description: 'Đạt chuẩn NVIDIA Studio dành cho nhà sáng tạo nội dung, kiến trúc sư và dựng phim 3D với màn hình cảm ứng QHD+ chuẩn màu tuyệt đối.',
  },
  {
    sku: 'KHT-ASUS-PROART16',
    name: 'ASUS ProArt P16 Ryzen AI 9 HX 370 RTX 4070',
    slug: 'asus-proart-p16-rtx4070',
    brand: 'ASUS',
    categorySlug: 'do-hoa',
    price: 54990000,
    originalPrice: 58990000,
    stock: 4,
    cpu: 'AMD Ryzen AI 9 HX 370 (50 TOPS NPU)',
    ram: '32GB LPDDR5X',
    storage: '1TB SSD Gen 4',
    gpu: 'NVIDIA GeForce RTX 4070 8GB',
    screen: '16" 4K OLED 100% DCI-P3 Pantone',
    battery: '90Wh',
    weight: '1.85 kg',
    os: 'Windows 11 Pro',
    imageUrl: '/assets/laptops/asus-proart.jpg',
    badge: 'Flagship',
    isFeatured: 0,
    rating: 5.0,
    reviewCount: 9,
    description: 'Trạm đồ họa di động siêu mỏng tích hợp vòng xoay ASUS DialPad chuyên dụng cho Adobe Creative Cloud, màn hình 4K OLED chuẩn Pantone.',
  },
  {
    sku: 'KHT-MSI-MOD14',
    name: 'MSI Modern 14 C13M Core i5-1335U',
    slug: 'msi-modern-14-c13m-i5',
    brand: 'MSI',
    categorySlug: 'van-phong',
    price: 13490000,
    originalPrice: 15490000,
    stock: 28,
    cpu: 'Intel Core i5-1335U',
    ram: '16GB DDR4',
    storage: '512GB SSD NVMe',
    gpu: 'Intel Iris Xe Graphics',
    screen: '14" FHD IPS 60Hz',
    battery: '39.3Wh',
    weight: '1.40 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/msi-modern.jpg',
    badge: 'Tiết kiệm',
    isFeatured: 0,
    rating: 4.6,
    reviewCount: 47,
    description: 'Nhẹ chỉ 1.4kg, bản lề mở 180 độ linh hoạt, giá cực kỳ dễ tiếp cận cho sinh viên năm nhất và nhân sự văn phòng.',
  },
  {
    sku: 'KHT-ACER-SWIFT14',
    name: 'Acer Swift Go 14 OLED Core Ultra 5 125H',
    slug: 'acer-swift-go-14-oled',
    brand: 'Acer',
    categorySlug: 'mong-nhe',
    price: 21990000,
    originalPrice: 24490000,
    stock: 15,
    cpu: 'Intel Core Ultra 5 125H',
    ram: '16GB LPDDR5X',
    storage: '512GB SSD Gen 4',
    gpu: 'Intel Arc Graphics',
    screen: '14" 2.8K OLED 90Hz 100% DCI-P3',
    battery: '65Wh',
    weight: '1.32 kg',
    os: 'Windows 11 Home',
    imageUrl: '/assets/laptops/acer-swift.jpg',
    badge: 'Màn OLED',
    isFeatured: 0,
    rating: 4.8,
    reviewCount: 22,
    description: 'Màn hình 2.8K OLED sắc nét đạt chuẩn DisplayHDR True Black 500 cùng 2 cổng Thunderbolt 4 tiện lợi kết nối màn hình rời 4K.',
  },
  {
    sku: 'KHT-DELL-PREC5680',
    name: 'Dell Precision 5680 i7-13800H RTX 2000 Ada',
    slug: 'dell-precision-5680-workstation',
    brand: 'Dell',
    categorySlug: 'do-hoa',
    price: 52990000,
    originalPrice: 56990000,
    stock: 3,
    cpu: 'Intel Core i7-13800H vPro',
    ram: '32GB LPDDR5',
    storage: '1TB SSD Gen 4',
    gpu: 'NVIDIA RTX 2000 Ada 8GB',
    screen: '16" FHD+ 100% DCI-P3 500 nits',
    battery: '99.5Wh',
    weight: '1.91 kg',
    os: 'Windows 11 Pro',
    imageUrl: '/assets/laptops/dell-precision.jpg',
    badge: 'Workstation',
    isFeatured: 0,
    rating: 4.9,
    reviewCount: 8,
    description: 'Máy trạm di động đạt chứng nhận ISV cho AutoCAD, SolidWorks, Revit và phân tích dữ liệu lớn, pin 99.5Wh tối đa chuẩn hàng không.',
  },
];

function seedDatabase(db) {
  const upsertCategory = db.prepare(`
    INSERT INTO categories (name, slug, description)
    VALUES (?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, description = excluded.description
  `);
  for (const cat of CATEGORIES) {
    upsertCategory.run(cat.name, cat.slug, cat.description);
  }

  const categoryRows = db.prepare('SELECT id, slug FROM categories').all();
  const catMap = Object.fromEntries(categoryRows.map((c) => [c.slug, c.id]));

  const upsertProduct = db.prepare(`
    INSERT INTO products (
      sku, name, slug, brand, category_id, price, original_price, stock,
      cpu, ram, storage, gpu, screen, battery, weight, os,
      image_url, badge, description, is_featured, rating, review_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(sku) DO UPDATE SET image_url = excluded.image_url
  `);

  for (const p of PRODUCTS) {
    upsertProduct.run(
      p.sku, p.name, p.slug, p.brand, catMap[p.categorySlug],
      p.price, p.originalPrice, p.stock,
      p.cpu, p.ram, p.storage, p.gpu, p.screen, p.battery, p.weight, p.os,
      p.imageUrl, p.badge, p.description, p.isFeatured, p.rating, p.reviewCount
    );
  }

  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@khtlaptop.vn');
  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (full_name, email, password_hash, phone, address, role)
      VALUES (?, ?, ?, ?, ?, 'admin')
    `).run(
      'Kha Hữu Toàn (Admin)',
      'admin@khtlaptop.vn',
      hashPassword('Admin@123456'),
      '0909123456',
      '475A Điện Biên Phủ, P.25, Q.Bình Thạnh, TP.HCM'
    );
  }

  const existingCustomer = db.prepare('SELECT id FROM users WHERE email = ?').get('khachhang@khtlaptop.vn');
  let customerId = existingCustomer?.id;
  if (!existingCustomer) {
    const res = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, phone, address, role)
      VALUES (?, ?, ?, ?, ?, 'customer')
    `).run(
      'Nguyễn Minh Khôi',
      'khachhang@khtlaptop.vn',
      hashPassword('User@123456'),
      '0912345678',
      '120 Nguyễn Văn Cừ, Q.5, TP.HCM'
    );
    customerId = Number(res.lastInsertRowid);
  }

  // Seed sample orders if none exist
  const orderCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
  if (orderCount === 0 && customerId) {
    const p1 = db.prepare('SELECT * FROM products WHERE sku = ?').get('KHT-MBP14-M4');
    const p2 = db.prepare('SELECT * FROM products WHERE sku = ?').get('KHT-ASUS-ZEN14');
    if (p1 && p2) {
      const o1 = db.prepare(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, shipping_address,
          payment_method, note, subtotal, shipping_fee, total_amount, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'KHT-20261201-0001',
        customerId,
        'Nguyễn Minh Khôi',
        '0912345678',
        '120 Nguyễn Văn Cừ, Q.5, TP.HCM',
        'BANK_TRANSFER',
        'Giao giờ hành chính, cài sẵn bộ công cụ văn phòng',
        p1.price,
        0,
        p1.price,
        'DELIVERED'
      );
      db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(Number(o1.lastInsertRowid), p1.id, p1.name, p1.sku, p1.price, 1, p1.price);

      const o2 = db.prepare(`
        INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, shipping_address,
          payment_method, note, subtotal, shipping_fee, total_amount, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'KHT-20261205-0002',
        customerId,
        'Nguyễn Minh Khôi',
        '0912345678',
        '120 Nguyễn Văn Cừ, Q.5, TP.HCM',
        'COD',
        'Kiểm tra máy trước khi thanh toán',
        p2.price,
        0,
        p2.price,
        'CONFIRMED'
      );
      db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, product_sku, unit_price, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(Number(o2.lastInsertRowid), p2.id, p2.name, p2.sku, p2.price, 1, p2.price);
    }
  }

  // Seed sample reviews if none exist
  const revCount = db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt;
  if (revCount === 0 && customerId) {
    const firstProducts = db.prepare('SELECT id FROM products ORDER BY id ASC LIMIT 4').all();
    const sampleComments = [
      'Máy chạy cực mượt, build code nhanh, màn hình sắc nét, shop giao hàng đúng hẹn và hỗ trợ nhiệt tình.',
      'Đóng gói cẩn thận nguyên seal, kiểm tra bảo hành chính hãng đầy đủ 24 tháng. Rất đáng tiền!',
      'Thiết kế đẹp và nhẹ hơn mong đợi, pin dùng học trên trường cả ngày không cần mang sạc.',
      'Tản nhiệt tốt, hiệu năng ổn định cho cả học tập và chơi game nặng. Sẽ giới thiệu bạn bè ủng hộ.',
    ];
    const insertRev = db.prepare('INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)');
    firstProducts.forEach((p, idx) => {
      insertRev.run(p.id, customerId, 5, sampleComments[idx]);
    });
  }
}

if (require.main === module) {
  const db = createDatabase();
  seedDatabase(db);
  const stats = {
    categories: db.prepare('SELECT COUNT(*) AS c FROM categories').get().c,
    products: db.prepare('SELECT COUNT(*) AS c FROM products').get().c,
    users: db.prepare('SELECT COUNT(*) AS c FROM users').get().c,
    orders: db.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
  };
  console.log('Seeded database successfully:', stats);
  db.close();
}

module.exports = {
  hashPassword,
  verifyPassword,
  seedDatabase,
};
