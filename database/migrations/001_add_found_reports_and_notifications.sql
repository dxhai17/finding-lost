-- ==============================================================================
-- Migration 001: Báo nhặt được đồ cho tin báo mất (found reports) + thông báo (notifications)
-- Chạy được nhiều lần (IF NOT EXISTS). Đã đồng bộ vào database/schema.sql.
-- ==============================================================================

-- 9. BẢNG FOUND_REPORTS: Người nhặt được đồ gửi minh chứng cho một tin báo mất (LOST)
CREATE TABLE IF NOT EXISTS found_reports (
    id BIGSERIAL PRIMARY KEY,
    lost_item_id BIGINT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    finder_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    found_location VARCHAR(200) NOT NULL,
    found_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'CONFIRMED', 'REJECTED'
    owner_note TEXT, -- Lý do / ghi chú của người mất đồ khi xác nhận hoặc từ chối
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_found_reports_lost_item ON found_reports(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_found_reports_finder ON found_reports(finder_id);
CREATE INDEX IF NOT EXISTS idx_found_reports_status ON found_reports(status);

-- Mỗi người chỉ có tối đa 1 báo cáo đang chờ cho cùng một tin báo mất
CREATE UNIQUE INDEX IF NOT EXISTS uq_found_reports_pending
    ON found_reports(lost_item_id, finder_id)
    WHERE status = 'PENDING';

DROP TRIGGER IF EXISTS trg_found_reports_updated_at ON found_reports;
CREATE TRIGGER trg_found_reports_updated_at
BEFORE UPDATE ON found_reports
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();

-- 10. BẢNG FOUND_REPORT_IMAGES: Ảnh minh chứng của báo cáo nhặt được
CREATE TABLE IF NOT EXISTS found_report_images (
    id BIGSERIAL PRIMARY KEY,
    found_report_id BIGINT NOT NULL REFERENCES found_reports(id) ON DELETE CASCADE,
    storage_url VARCHAR(500) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_found_report_images_report ON found_report_images(found_report_id);

-- 11. BẢNG NOTIFICATIONS: Thông báo trong hệ thống cho mọi loại tài khoản
CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(40) NOT NULL, -- 'FOUND_REPORT_SUBMITTED', 'FOUND_REPORT_CONFIRMED', 'FOUND_REPORT_REJECTED', 'LOST_ITEM_RESOLVED'
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(300), -- Đường dẫn trang web để mở khi bấm vào thông báo
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, is_read, created_at DESC);
