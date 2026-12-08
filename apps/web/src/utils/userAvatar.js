import avatarChien from '../assets/users/avatar-chien.jpg'
import avatarDuc from '../assets/users/avatar-duc.jpg'
import avatarHai from '../assets/users/avatar-hai.jpg'
import avatarSon from '../assets/users/avatar-son.jpg'
import avatarTrang from '../assets/users/avatar-trang.jpg'
import defaultUserAvatar from '../assets/users/user.svg'

// Khóa = tên không dấu, chữ thường. Tên khác (tài khoản mới, test, không tên) dùng user.svg
const AVATAR_BY_NAME = {
  'do xuan hai': avatarHai,
  'nguyen van chien': avatarChien,
  'vo dinh minh duc': avatarDuc,
  'pham viet nam son': avatarSon,
  'nguyen thi trang': avatarTrang,
}

function normalizeName(name = '') {
  return String(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function getUserAvatar(fullName) {
  return AVATAR_BY_NAME[normalizeName(fullName)] || defaultUserAvatar
}

// Ảnh mặc định là icon vector nên cần class riêng để thu nhỏ vào giữa khung thay vì bị cắt
export function getUserAvatarClass(fullName) {
  return AVATAR_BY_NAME[normalizeName(fullName)] ? '' : 'is-default-avatar'
}
