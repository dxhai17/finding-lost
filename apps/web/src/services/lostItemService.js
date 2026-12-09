import apiClient, { getApiErrorMessage } from './apiClient'
import { compressImages } from '../utils/imageCompress'

// Đăng và tra cứu tin báo mất đồ (luôn là loại LOST)
export const lostItemService = {
  async createLostItem({ categoryId, title, description, approximateLocation, occurredAt, files = [] }) {
    try {
      const formData = new FormData()
      formData.append('categoryId', String(categoryId))
      formData.append('title', title)
      formData.append('description', description)
      formData.append('approximateLocation', approximateLocation)
      formData.append('occurredAt', occurredAt)
      const compressed = await compressImages(files)
      compressed.forEach((file) => formData.append('images', file))

      const res = await apiClient.post('/lost-items', formData)
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể đăng tin báo mất'), { cause: error })
    }
  },

  // Tin báo mất đang mở và còn hiển thị công khai (để người nhặt được chọn)
  async getOpenLostItems({ keyword = '', categoryId = '' } = {}) {
    try {
      const params = { type: 'LOST', status: 'OPEN' }
      if (keyword.trim()) params.keyword = keyword.trim()
      if (categoryId) params.categoryId = categoryId
      const res = await apiClient.get('/items', { params })
      return res.data.data || []
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể tải danh sách tin báo mất'), { cause: error })
    }
  },
}
