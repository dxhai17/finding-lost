import apiClient, { getApiErrorMessage } from './apiClient'

// Thông báo trong hệ thống cho mọi loại tài khoản
export const notificationService = {
  async getMyNotifications() {
    try {
      const res = await apiClient.get('/notifications')
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể tải thông báo'), { cause: error })
    }
  },

  async getUnreadCount() {
    try {
      const res = await apiClient.get('/notifications/unread-count')
      return res.data.data.unreadCount
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể tải số thông báo'), { cause: error })
    }
  },

  async markAsRead(notificationId) {
    try {
      const res = await apiClient.patch(`/notifications/${notificationId}/read`)
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể cập nhật thông báo'), { cause: error })
    }
  },

  async markAllAsRead() {
    try {
      const res = await apiClient.patch('/notifications/read-all')
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể cập nhật thông báo'), { cause: error })
    }
  },
}
