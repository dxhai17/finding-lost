// Kịch bản video demo (~3 phút). Mỗi cảnh gồm:
//   id        : tên file audio (work/audio/<id>.mp3)
//   narration : lời thuyết minh tiếng Việt (viết đúng như muốn đọc, ngắt câu bằng dấu chấm/phẩy)
//   run       : các thao tác trên trình duyệt trong lúc giọng đọc phát
// Sửa lời thuyết minh ở đây rồi chạy lại: npm run all

async function loginAs(d, page, account) {
  await d.safe('mở trang đăng nhập', async () => {
    await d.click('header a[href="/login"]', { settle: 1500 })
  })
  if (!page.url().includes('/login')) await d.goto('/login')
  await d.type('input[type="email"]', account.email)
  await d.type('input[type="password"]', account.password, { delay: 60 })
  await d.click('button[type="submit"]', { settle: 800 })
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20000 })
  await d.pause(1500)
}

async function logout(d, page) {
  await d.safe('đăng xuất', async () => {
    const logoutBtn = page.locator('button:has-text("Đăng xuất")').first()
    await d.click(logoutBtn, { settle: 1500 })
  })
}

// Menu bên trái của khu quản trị/nhân viên đổi nhãn theo từng trang => chọn theo đường dẫn (href).
// Nếu menu hiện tại không có mục đó thì mở thẳng bằng URL.
async function openAdminMenu(d, page, href) {
  await d.safe(`mở ${href}`, async () => {
    const link = page.locator(`a.a01-menu-btn[href="${href}"]`).first()
    if (await link.count()) {
      await d.click(link, { settle: 1800 })
    } else {
      await d.goto(href)
    }
  })
}

export const scenes = [
  {
    id: '01-gioi-thieu',
    title: 'Giới thiệu hệ thống',
    narration:
      'Xin chào các bạn. Đây là video giới thiệu hệ thống School Lost and Found, nền tảng tìm đồ thất lạc dành cho sinh viên và cán bộ nhà trường. ' +
      'Hệ thống giúp người đánh mất đồ và người nhặt được đồ kết nối với nhau nhanh chóng, minh bạch và có kiểm duyệt. ' +
      'Đây là trang chủ, gồm banner giới thiệu, ô tìm kiếm nhanh và các tin đăng mới nhất.',
    async run({ d }) {
      await d.goto('/')
      await d.pause(2500)
      await d.scroll(450, { duration: 2600 })
      await d.pause(1500)
      await d.scrollTop()
    },
  },
  {
    id: '02-trang-chu',
    title: 'Danh sách tin ở trang chủ',
    narration:
      'Ở phần tin đăng gần đây, bạn có thể chuyển nhanh giữa tin báo mất và tin nhặt được. ' +
      'Mỗi thẻ tin hiển thị nhãn loại tin, ảnh minh họa, địa điểm và thời gian xảy ra. ' +
      'Nếu tin chưa có ảnh, hệ thống dùng hình linh vật mặc định để giao diện luôn đồng đều.',
    async run({ d }) {
      await d.scroll(520, { duration: 2200 })
      await d.safe('tab Báo mất', async () => d.click('text=Báo mất', { settle: 1800 }))
      await d.safe('tab Nhặt được', async () => d.click('text=Nhặt được', { settle: 1800 }))
      await d.scrollTop()
    },
  },
  {
    id: '03-dieu-huong',
    title: 'Thanh điều hướng',
    narration:
      'Thanh điều hướng phía trên gồm các mục: Trang chủ, Tìm đồ, Đăng tin và Yêu cầu của tôi. ' +
      'Bên phải là nút đăng nhập và đăng ký. Bây giờ, ta vào trang Tìm đồ.',
    async run({ d }) {
      await d.hover('header nav a[href="/"]')
      await d.hover('header nav a[href="/search"]')
      await d.pause(800)
      await d.click('header nav a[href="/search"]', { settle: 2200 })
    },
  },
  {
    id: '04-tim-do',
    title: 'Trang tìm đồ',
    narration:
      'Trang tìm đồ hiển thị kết quả dạng danh sách ở bên trái. Bộ lọc nằm ở góc bên phải, gồm từ khóa, loại tin, danh mục và khu vực. ' +
      'Ví dụ, ta gõ từ khóa là thẻ rồi áp dụng bộ lọc. Mỗi trang hiển thị tối đa mười tin, và bạn chuyển trang ở cuối danh sách.',
    async run({ d, page }) {
      await d.pause(1500)
      await d.safe('nhập từ khóa', async () => d.type('.p02-filter-card .p02-keyword-input-wrap input', 'thẻ'))
      await d.safe('áp dụng bộ lọc', async () => d.click('button:has-text("Áp dụng bộ lọc")', { settle: 2500 }))
      await d.safe('xóa lọc', async () => d.click('button:has-text("Xóa lọc")', { settle: 2500 }))
      await d.scroll(900, { duration: 2400 })
      await d.safe('sang trang 2', async () => {
        const next = page.locator('.p02-page-num', { hasText: '2' })
        if (await next.count()) await d.click(next, { settle: 2000 })
      })
      await d.scrollTop()
    },
  },
  {
    id: '05-chi-tiet',
    title: 'Chi tiết tin đăng',
    narration:
      'Bấm vào một tin để xem chi tiết: thư viện ảnh, mô tả, địa điểm, thời gian và trạng thái xử lý. ' +
      'Người dùng cần đăng nhập mới có thể gửi yêu cầu nhận đồ, kèm bằng chứng để chứng minh đó là đồ của mình.',
    async run({ d }) {
      await d.click('.p02-list-card', { settle: 2500 })
      await d.scroll(500, { duration: 2200 })
      await d.pause(1200)
      await d.scrollTop()
    },
  },
  {
    id: '06-dang-nhap',
    title: 'Đăng nhập tài khoản sinh viên',
    narration:
      'Bây giờ ta đăng nhập bằng tài khoản sinh viên. Nhập email của trường và mật khẩu, sau đó bấm Đăng nhập. ' +
      'Hệ thống xác thực bằng token và phân quyền theo vai trò: người dùng, kiểm duyệt viên và quản trị viên.',
    async run({ d, page, config }) {
      await loginAs(d, page, config.user)
    },
  },
  {
    id: '07-dang-tin',
    title: 'Đăng tin mới',
    narration:
      'Sinh viên có thể đăng tin báo mất hoặc nhặt được ở mục Đăng tin. ' +
      'Biểu mẫu gồm loại tin, danh mục, tiêu đề, mô tả, địa điểm, thời gian và tối đa năm ảnh. ' +
      'Ảnh được tự động nén trước khi tải lên kho lưu trữ, giúp tải nhanh và tiết kiệm dung lượng.',
    async run({ d, page, config }) {
      await d.click('header nav a[href="/items/new"]', { settle: 2000 })
      await d.safe('chọn danh mục', async () => {
        const select = page.locator('form select').first()
        await select.waitFor({ state: 'visible', timeout: 8000 })
        const options = await select.locator('option').evaluateAll((els) => els.map((el) => el.value).filter(Boolean))
        if (options.length > 1) await d.select(select, options[1])
      })
      await d.safe('nhập tiêu đề', async () =>
        d.type('form input[type="text"]', 'Đánh rơi thẻ sinh viên tại thư viện', { delay: 55 }))
      await d.safe('nhập mô tả', async () =>
        d.type('form textarea', 'Thẻ sinh viên màu xanh, bị rơi gần khu vực bàn đọc tầng hai.', { delay: 40 }))
      await d.scroll(300, { duration: 1500 })
      if (config.submit) {
        await d.safe('gửi tin', async () => d.click('form button[type="submit"]', { settle: 3500 }))
      }
      await d.pause(1500)
    },
  },
  {
    id: '08-yeu-cau',
    title: 'Yêu cầu của tôi',
    narration:
      'Mục Yêu cầu của tôi cho biết tiến trình của các yêu cầu nhận đồ đã gửi: đang chờ xử lý, đã được duyệt, đã bàn giao hoặc bị từ chối. ' +
      'Người dùng cũng có thể rút lại yêu cầu của mình khi cần.',
    async run({ d }) {
      await d.click('header nav a[href="/my-claims"]', { settle: 2500 })
      await d.scroll(350, { duration: 2000 })
      await d.pause(1500)
      await d.scrollTop()
    },
  },
  {
    id: '09-chuyen-admin',
    title: 'Đăng xuất và đăng nhập quản trị viên',
    narration:
      'Tiếp theo, ta đăng xuất và chuyển sang vai trò quản trị viên để xem các chức năng quản lý của hệ thống. ' +
      'Quản trị viên có quyền cao nhất, bao gồm quản lý người dùng, danh mục, kiểm duyệt tin, xử lý yêu cầu và xem nhật ký hoạt động.',
    async run({ d, page, config }) {
      await logout(d, page)
      await loginAs(d, page, config.admin)
      await d.safe('vào khu quản trị', async () => d.click('header a[href="/admin"]', { settle: 2500 }))
    },
  },
  {
    id: '10-tong-quan',
    title: 'Tổng quan quản trị',
    narration:
      'Đây là trang tổng quan của quản trị viên. Phía trên là các chỉ số thống kê như tổng số tin, số yêu cầu đang chờ và số người dùng. ' +
      'Bên dưới là danh sách tin mới và hoạt động gần đây. Thanh menu bên trái dẫn đến tất cả chức năng quản lý.',
    async run({ d, page }) {
      if (!page.url().includes('/admin')) await d.goto('/admin')
      await d.pause(2000)
      await d.scroll(600, { duration: 2800 })
      await d.pause(1500)
      await d.scrollTop()
    },
  },
  {
    id: '11-nguoi-dung',
    title: 'Quản lý người dùng',
    narration:
      'Mục Quản lý người dùng liệt kê toàn bộ tài khoản, kèm ảnh đại diện, vai trò và trạng thái. ' +
      'Quản trị viên bấm vào một người dùng để xem chi tiết, đổi vai trò hoặc khóa và mở khóa tài khoản.',
    async run({ d, page }) {
      await openAdminMenu(d, page, '/admin/users')
      await d.pause(1500)
      await d.safe('chọn người dùng', async () => d.click('tbody tr', { settle: 2500 }))
      await d.pause(1200)
    },
  },
  {
    id: '12-danh-muc',
    title: 'Quản lý danh mục',
    narration:
      'Mục Quản lý danh mục cho phép thêm, sửa hoặc ẩn các nhóm đồ vật như ví tiền, thiết bị điện tử, thẻ giấy tờ và balo túi xách. ' +
      'Mỗi danh mục có biểu tượng riêng, giúp người dùng nhận biết nhanh.',
    async run({ d, page }) {
      await openAdminMenu(d, page, '/admin/categories')
      await d.pause(1500)
      await d.safe('chọn danh mục', async () => d.click('tbody tr', { settle: 2200 }))
      await d.pause(1200)
    },
  },
  {
    id: '13-kiem-duyet',
    title: 'Kiểm duyệt tin đăng',
    narration:
      'Kiểm duyệt tin đăng là nơi nhân viên xem lại các tin mới. Họ có thể xem ảnh, đọc mô tả, ẩn tin vi phạm hoặc khôi phục tin đã ẩn, ' +
      'để nội dung trên hệ thống luôn đáng tin cậy.',
    async run({ d, page }) {
      await openAdminMenu(d, page, '/staff/review')
      await d.pause(1500)
      await d.safe('chọn một tin', async () => d.click('.m02-card-thumb', { settle: 2500 }))
      await d.pause(1200)
    },
  },
  {
    id: '14-yeu-cau-ban-giao',
    title: 'Yêu cầu nhận đồ và bàn giao',
    narration:
      'Với các yêu cầu nhận đồ, nhân viên đối chiếu bằng chứng do người dùng gửi, rồi duyệt hoặc từ chối. ' +
      'Khi đồ vật được trao tận tay, nhân viên xác nhận bàn giao và hệ thống ghi nhận hoàn tất.',
    async run({ d, page }) {
      await openAdminMenu(d, page, '/staff/claims')
      await d.pause(1500)
      await d.safe('chọn một yêu cầu', async () => d.click('.m02-card-thumb', { settle: 2500 }))
      await d.pause(1200)
    },
  },
  {
    id: '15-nhat-ky',
    title: 'Nhật ký hoạt động',
    narration:
      'Cuối cùng là Nhật ký hoạt động. Mọi thao tác quan trọng như đăng nhập, duyệt tin hay bàn giao đều được ghi lại, ' +
      'kèm người thực hiện và thời điểm, giúp quản trị viên truy vết khi cần.',
    async run({ d, page }) {
      await openAdminMenu(d, page, '/admin/audit')
      await d.pause(1500)
      await d.scroll(300, { duration: 1800 })
      await d.safe('xem chi tiết nhật ký', async () => d.click('tbody tr', { settle: 2200 }))
    },
  },
  {
    id: '16-ket-thuc',
    title: 'Kết thúc',
    narration:
      'Trên đây là toàn bộ luồng hoạt động của hệ thống School Lost and Found. ' +
      'Cảm ơn các bạn đã theo dõi, và hy vọng hệ thống sẽ giúp mọi món đồ thất lạc sớm trở về với chủ nhân.',
    async run({ d }) {
      await d.scrollTop()
      await d.pause(1500)
    },
  },
]
