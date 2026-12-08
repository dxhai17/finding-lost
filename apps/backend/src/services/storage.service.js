const { createClient } = require('@supabase/supabase-js');

const BUCKET = process.env.SUPABASE_BUCKET || 'uploads';

let client = null;

// Khởi tạo lazy để biến môi trường luôn được dotenv nạp xong trước khi dùng
const getClient = () => {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    const err = new Error('Thiếu cấu hình SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY ở backend');
    err.code = 'STORAGE_NOT_CONFIGURED';
    err.status = 500;
    throw err;
  }

  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
};

// Upload buffer ảnh lên Supabase Storage, trả về { storagePath, storageUrl (public URL) }
const uploadBuffer = async (folder, filename, buffer, contentType) => {
  const supabase = getClient();
  const storagePath = `${folder}/${filename}`;

  const { error } = await supabase.storage.from(BUCKET).upload(storagePath, buffer, {
    contentType,
    upsert: false,
  });
  if (error) {
    const err = new Error(`Không thể lưu ảnh lên kho lưu trữ: ${error.message}`);
    err.code = 'STORAGE_UPLOAD_FAILED';
    err.status = 502;
    throw err;
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  return { storagePath, storageUrl: data.publicUrl };
};

// Xóa danh sách đường dẫn trong bucket (lỗi xóa không được làm hỏng request chính)
const removePaths = async (paths = []) => {
  const valid = paths.filter(Boolean);
  if (valid.length === 0) return;
  try {
    const { error } = await getClient().storage.from(BUCKET).remove(valid);
    if (error) console.error('Storage remove error:', error.message);
  } catch (err) {
    console.error('Storage remove error:', err.message);
  }
};

// Xóa các file vừa upload (dùng khi validate thất bại sau khi đã upload)
const removeUploadedFiles = (files = []) =>
  removePaths(files.map((file) => file && file.storagePath));

// Từ public URL suy ra đường dẫn trong bucket; trả null nếu không phải ảnh của bucket này (ảnh cũ /uploads/...)
const pathFromPublicUrl = (storageUrl) => {
  if (!storageUrl) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = storageUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(storageUrl.slice(idx + marker.length));
};

const removeByPublicUrl = (storageUrl) => removePaths([pathFromPublicUrl(storageUrl)]);

module.exports = {
  uploadBuffer,
  removeUploadedFiles,
  removeByPublicUrl,
};
