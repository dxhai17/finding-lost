import apiClient, { getApiErrorMessage } from './apiClient'
import { compressImages } from '../utils/imageCompress'

// Báo cáo nhặt được đồ gửi cho một tin báo mất, và phản hồi của người mất đồ
export const foundReportService = {
  async submitFoundReport(lostItemId, { description, foundLocation, foundAt, files = [] }) {
    try {
      const formData = new FormData()
      formData.append('description', description)
      formData.append('foundLocation', foundLocation)
      formData.append('foundAt', foundAt)
      const compressed = await compressImages(files)
      compressed.forEach((file) => formData.append('images', file))

      const res = await apiClient.post(`/lost-items/${lostItemId}/found-reports`, formData)
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể gửi báo cáo nhặt được đồ'), { cause: error })
    }
  },

  async getFoundReport(reportId) {
    try {
      const res = await apiClient.get(`/found-reports/${reportId}`)
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể tải báo cáo nhặt được đồ'), { cause: error })
    }
  },

  async confirmFoundReport(reportId, note = '') {
    try {
      const res = await apiClient.post(`/found-reports/${reportId}/confirm`, { note })
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể xác nhận báo cáo'), { cause: error })
    }
  },

  async rejectFoundReport(reportId, note = '') {
    try {
      const res = await apiClient.post(`/found-reports/${reportId}/reject`, { note })
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể từ chối báo cáo'), { cause: error })
    }
  },
}
