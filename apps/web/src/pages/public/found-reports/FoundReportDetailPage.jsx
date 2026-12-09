import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { AlertCircle, CheckCircle2, EyeOff, HandHeart, PackageSearch, XCircle } from 'lucide-react'
import PublicHeader from '../../../components/PublicHeader'
import { ConfirmDialog, ReasonDialog, ImageLightboxDialog } from '../../../components/ActionDialogs'
import { foundReportService } from '../../../services/foundReportService'
import { formatDateTime } from '../../../utils/itemImageHelper'
import { ReportStatusBanner, ImageGallery, ContactCard, InfoLine } from './FoundReportParts'
import '../../../components/MemberForm.css'
import '../Home.css'
import './FoundReportDetail.css'

// Trang xem báo cáo nhặt được: người mất đồ đối chiếu ảnh / mô tả rồi xác nhận (ẩn tin) hoặc từ chối.
// Người nhặt được và Admin/Cán bộ xem được trạng thái, không có nút xử lý.
export default function FoundReportDetailPage() {
  const { reportId } = useParams()
  const location = useLocation()
  const [report, setReport] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState(() =>
    location.state?.justSubmitted ? { type: 'success', text: 'Đã gửi minh chứng. Chủ đồ sẽ nhận được thông báo để xác nhận.' } : null
  )
  const [dialog, setDialog] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState('')

  const loadReport = useCallback(() => foundReportService.getFoundReport(reportId), [reportId])

  useEffect(() => {
    let cancelled = false
    loadReport()
      .then((data) => {
        if (!cancelled) setReport(data)
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [loadReport])

  const runDecision = async (action, note, successText) => {
    setSubmitting(true)
    try {
      await action(reportId, note)
      setReport(await loadReport())
      setFeedback({ type: 'success', text: successText })
      setDialog('')
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
      setDialog('')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirm = () =>
    runDecision(foundReportService.confirmFoundReport, '', 'Đã xác nhận đúng món. Tin báo mất đã được ẩn và người nhặt được đã được thông báo.')

  const handleReject = (reason) =>
    runDecision(foundReportService.rejectFoundReport, reason, 'Đã báo cho người nhặt được biết đây không phải món đồ của bạn.')

  return (
    <div className="p01-home-wrapper">
      <PublicHeader />
      <main className="mf-page mf-page-wide">
        {loadError && <div className="mf-alert mf-alert-error"><AlertCircle size={16} /><span>{loadError}</span></div>}
        {!report && !loadError && <div className="mf-empty">Đang tải báo cáo...</div>}

        {report && (
          <div className="mf-card">
            <h1 className="mf-heading">
              <HandHeart size={22} color="#2E7D32" />
              Báo cáo nhặt được đồ #{report.id}
            </h1>
            <p className="mf-subheading">Gửi lúc {formatDateTime(report.createdAt)} bởi {report.finder.fullName}</p>

            {feedback && (
              <div className={`mf-alert ${feedback.type === 'error' ? 'mf-alert-error' : 'mf-alert-success'}`} style={{ marginBottom: 12 }}>
                {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                <span>{feedback.text}</span>
              </div>
            )}

            <ReportStatusBanner status={report.status} ownerNote={report.ownerNote} />

            <div className="p06-columns">
              <section className="p06-panel">
                <h2 className="p06-panel-title"><HandHeart size={16} />Minh chứng của người nhặt được</h2>
                <ImageGallery images={report.images} title="Minh chứng" onOpen={setLightboxUrl} />
                <p className="p06-description">{report.description}</p>
                <InfoLine label="Nơi nhặt được" value={report.foundLocation} />
                <InfoLine label="Thời gian nhặt" value={formatDateTime(report.foundAt)} />
                {report.viewerRelation !== 'FINDER' && <ContactCard title="Liên hệ người nhặt được" person={report.finder} />}
              </section>

              <section className="p06-panel p06-panel-lost">
                <h2 className="p06-panel-title"><PackageSearch size={16} />Tin báo mất: {report.lostItem.title}</h2>
                <ImageGallery images={report.lostItem.images} title={report.lostItem.title} onOpen={setLightboxUrl} />
                <p className="p06-description">{report.lostItem.description}</p>
                <InfoLine label="Danh mục" value={report.lostItem.categoryName} />
                <InfoLine label="Khu vực mất" value={report.lostItem.approximateLocation} />
                <InfoLine label="Thời gian mất" value={formatDateTime(report.lostItem.occurredAt)} />
                {report.viewerRelation === 'FINDER' && report.owner.email && (
                  <ContactCard title="Liên hệ chủ đồ để bàn giao" person={report.owner} />
                )}
              </section>
            </div>

            {report.canRespond && (
              <div className="mf-actions p06-actions">
                <button type="button" className="mf-btn mf-btn-primary" onClick={() => setDialog('confirm')}>
                  <EyeOff size={15} />Đúng món của tôi, ẩn tin báo mất
                </button>
                <button type="button" className="mf-btn mf-btn-danger" onClick={() => setDialog('reject')}>
                  <XCircle size={15} />Không phải món của tôi
                </button>
              </div>
            )}

            <div className="p06-footer-links">
              <Link to="/notifications">← Về trang thông báo</Link>
            </div>
          </div>
        )}
      </main>

      <ConfirmDialog
        open={dialog === 'confirm'}
        title="Xác nhận đúng món đồ của bạn"
        message="Tin báo mất sẽ được ẩn khỏi danh sách công khai. Người nhặt được, Quản trị viên và Cán bộ hỗ trợ sẽ nhận được thông báo. Các báo cáo khác đang chờ của tin này sẽ tự động bị từ chối."
        confirmLabel="Xác nhận và ẩn tin"
        submitting={submitting}
        onClose={() => setDialog('')}
        onConfirm={handleConfirm}
      />
      <ReasonDialog
        key={`reject-${report?.id || 'none'}`}
        open={dialog === 'reject'}
        title="Báo không đúng món đồ"
        description="Cho người nhặt được biết vì sao đây không phải món đồ bạn đã mất."
        fieldLabel="Lý do"
        confirmLabel="Gửi cho người nhặt"
        submitting={submitting}
        onClose={() => setDialog('')}
        onConfirm={handleReject}
      />
      <ImageLightboxDialog imageUrl={lightboxUrl} title="Ảnh đối chiếu" onClose={() => setLightboxUrl('')} />
    </div>
  )
}
