/**
 * 0-Token Zero-Leak Follow-Up Cadence Engine (D+0 / D+1 / D+3 / D+7 + Golden Moment Hot Radar)
 * Analyzes submissions & live Deal Room telemetry to surface exactly who Admin should message right now
 * with ready-to-copy personalized Vietnamese/English Zalo closing scripts.
 */

import type { DealRoomRecord } from '../types/dealRoom';
import type { Language, SubmittedRecord } from '../types/ideaForm';

export type FollowUpUrgency = 'golden_now' | 'd0_new' | 'd1_demo' | 'd3_proof' | 'd7_offer';

export interface FollowUpTaskItem {
  id: string;
  submissionId: string;
  requestCode: string;
  brandName: string;
  clientName: string;
  phoneZalo: string;
  urgency: FollowUpUrgency;
  badgeLabelVi: string;
  badgeLabelEn: string;
  reasonVi: string;
  reasonEn: string;
  zaloScriptVi: string;
  zaloScriptEn: string;
  dealUrl: string;
  priorityScore: number;
}

export function buildDealRoomUrl(dealToken: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ytuongkh.duyvo.win';
  return `${origin}/?deal=${encodeURIComponent(dealToken)}`;
}

export function computeZeroLeakFollowUpQueue(
  submissions: SubmittedRecord[],
  dealRooms: DealRoomRecord[],
  nowMs = Date.now()
): FollowUpTaskItem[] {
  const roomByReq = new Map(dealRooms.map((r) => [r.requestCode, r]));
  const tasks: FollowUpTaskItem[] = [];

  for (const sub of submissions) {
    if (sub.status === 'completed') continue;
    const room = roomByReq.get(sub.requestCode);
    const dealUrl = room ? buildDealRoomUrl(room.dealToken) : sub.deliveredDemoUrl || '';
    const brand = sub.formData.brandName || sub.formData.fullName || sub.requestCode;
    const client = sub.formData.fullName || 'anh/chị';

    // 1. GOLDEN MOMENT: Client opened Deal Room or clicked approve/deposit within the last 12 hours!
    if (room && room.lastViewedAt) {
      const viewedAgoHours = (nowMs - new Date(room.lastViewedAt).getTime()) / 3_600_000;
      if (viewedAgoHours <= 12 && room.status !== 'completed') {
        const isApproved = room.status === 'approved' || room.status === 'deposit_reported';
        tasks.push({
          id: `fu-golden-${sub.id}`,
          submissionId: sub.id,
          requestCode: sub.requestCode,
          brandName: brand,
          clientName: client,
          phoneZalo: sub.formData.phoneZalo,
          urgency: 'golden_now',
          badgeLabelVi: isApproved ? 'KHÁCH ĐÃ DUYỆT / BÁO CỌC' : 'THỜI ĐIỂM VÀNG · ĐANG XEM DEMO',
          badgeLabelEn: isApproved ? 'CLIENT APPROVED / DEPOSIT' : 'GOLDEN MOMENT · LIVE VIEW',
          reasonVi: isApproved
            ? `Khách vừa xác nhận duyệt phương án (${room.status === 'deposit_reported' ? 'đã báo CK cọc' : 'chờ xác nhận cọc'})`
            : `Khách mở Phòng Chốt Deal ${room.viewCount} lần (${Math.max(1, Math.round(room.totalTimeSec / 60))} phút xem, gần nhất ${Math.max(1, Math.round(viewedAgoHours * 60))} phút trước).`,
          reasonEn: isApproved
            ? `Client approved proposal (${room.status}).`
            : `Client opened Deal Room ${room.viewCount}x (${Math.max(1, Math.round(viewedAgoHours * 60))}m ago).`,
          zaloScriptVi: isApproved
            ? `Chào ${client}, em vừa nhận được xác nhận duyệt phương án dự án ${brand} (${sub.requestCode}) từ Phòng Chốt Deal! Em sẽ tiến hành khởi tạo hạ tầng Cloudflare & lịch triển khai ngay trong hôm nay và gửi lại biên nhận cho anh/chị nhé.`
            : `Chào ${client}, em thấy anh/chị vừa xem qua Phòng Chốt Deal & Bản Demo cho ${brand}. Anh/chị thấy bố cục và tốc độ bản Demo thế nào ạ? Nếu có điểm nào muốn tinh chỉnh nhỏ trước khi chốt cọc, anh/chị nhắn em 1 câu để em xử lý ngay trong hôm nay nhé!`,
          zaloScriptEn: `Hi ${client}, I saw you were reviewing the Deal Room & Demo for ${brand}. Any quick tweaks you'd like us to adjust before locking in launch?`,
          dealUrl,
          priorityScore: isApproved ? 100 : 95,
        });
        continue;
      }
    }

    const createdHours = (nowMs - new Date(sub.submittedAt).getTime()) / 3_600_000;
    const updatedHours = (nowMs - new Date(sub.updatedAt || sub.submittedAt).getTime()) / 3_600_000;

    // 2. D+0 NEW BRIEF (> 3 hours without moving to demo_sent)
    if (sub.status === 'new' && createdHours >= 3) {
      tasks.push({
        id: `fu-d0-${sub.id}`,
        submissionId: sub.id,
        requestCode: sub.requestCode,
        brandName: brand,
        clientName: client,
        phoneZalo: sub.formData.phoneZalo,
        urgency: 'd0_new',
        badgeLabelVi: 'D+0 · CHẠM ĐẦU TIÊN',
        badgeLabelEn: 'D+0 · FIRST TOUCH',
        reasonVi: `Hồ sơ mới gửi ${Math.round(createdHours)} giờ trước, chưa chuyển trạng thái gửi Demo.`,
        reasonEn: `New brief submitted ${Math.round(createdHours)}h ago, awaiting first Demo touch.`,
        zaloScriptVi: `Chào ${client}, em đã nhận đủ hồ sơ ý tưởng ${sub.requestCode} cho thương hiệu ${brand}. Em đang lên khung kiến trúc & bản Demo tương tác miễn phí, dự kiến gửi anh/chị trải nghiệm sớm nhất. Anh/chị có bổ sung thêm logo hay ảnh sản phẩm nào gửi em tại đây nhé!`,
        zaloScriptEn: `Hi ${client}, we received brief ${sub.requestCode} for ${brand} and are building your complimentary interactive Demo.`,
        dealUrl,
        priorityScore: 85,
      });
      continue;
    }

    // 3. DEMO SENT CADENCE: D+1 / D+3 / D+7
    if (sub.status === 'demo_sent') {
      const daysSince = updatedHours / 24;
      if (daysSince >= 6) {
        tasks.push({
          id: `fu-d7-${sub.id}`,
          submissionId: sub.id,
          requestCode: sub.requestCode,
          brandName: brand,
          clientName: client,
          phoneZalo: sub.formData.phoneZalo,
          urgency: 'd7_offer',
          badgeLabelVi: 'D+7 · NHẮC HẠN ƯU ĐÃI GIỮ GIÁ',
          badgeLabelEn: 'D+7 · FINAL OFFER CHECK-IN',
          reasonVi: `Đã gửi Demo ${Math.floor(daysSince)} ngày chưa chốt — cần gửi mốc ưu đãi cuối cùng.`,
          reasonEn: `Demo sent ${Math.floor(daysSince)}d ago — send final courtesy offer reminder.`,
          zaloScriptVi: `Chào ${client}, bản Demo cho ${brand} sắp hết hạn lưu trữ trên máy chủ thử nghiệm. Nếu anh/chị muốn giữ nguyên mức giá ưu đãi và lịch lên sóng trong tuần này, anh/chị chỉ cần mở lại Phòng Chốt Deal${dealUrl ? ` (${dealUrl})` : ''} bấm duyệt là bên em giữ slot ngay ạ.`,
          zaloScriptEn: `Hi ${client}, your interactive Demo for ${brand} is nearing expiration. Let us know if you'd like to lock in your priority slot${dealUrl ? `: ${dealUrl}` : '.'}`,
          dealUrl,
          priorityScore: 72,
        });
      } else if (daysSince >= 2.5) {
        const qaLine = room?.qaComparison?.demoScore
          ? ` (điểm kiểm định kỹ thuật đạt ${room.qaComparison.demoScore}/100)`
          : '';
        tasks.push({
          id: `fu-d3-${sub.id}`,
          submissionId: sub.id,
          requestCode: sub.requestCode,
          brandName: brand,
          clientName: client,
          phoneZalo: sub.formData.phoneZalo,
          urgency: 'd3_proof',
          badgeLabelVi: 'D+3 · GỬI BẰNG CHỨNG QA & ROI',
          badgeLabelEn: 'D+3 · QA & ROI PROOF',
          reasonVi: `Đã gửi Demo ${Math.floor(daysSince)} ngày — thời điểm tốt nhất để gửi bảng so sánh tốc độ & ROI.`,
          reasonEn: `Demo sent ${Math.floor(daysSince)}d ago — follow up with QA scorecard & ROI.`,
          zaloScriptVi: `Chào ${client}, em gửi kèm thêm kết quả đo tốc độ & chuẩn SEO của bản Demo ${brand}${qaLine}. Bản thiết kế chạy trên hạ tầng Cloudflare giúp tải dưới 1 giây trên 4G và tối ưu tỷ lệ chốt đơn di động. Anh/chị xem chi tiết tại đây nhé${dealUrl ? `: ${dealUrl}` : '.'}`,
          zaloScriptEn: `Hi ${client}, sharing the speed & SEO scorecard for ${brand}${qaLine}. Full breakdown here${dealUrl ? `: ${dealUrl}` : '.'}`,
          dealUrl,
          priorityScore: 78,
        });
      } else if (daysSince >= 0.8) {
        tasks.push({
          id: `fu-d1-${sub.id}`,
          submissionId: sub.id,
          requestCode: sub.requestCode,
          brandName: brand,
          clientName: client,
          phoneZalo: sub.formData.phoneZalo,
          urgency: 'd1_demo',
          badgeLabelVi: 'D+1 · HỎI CẢM NHẬN BẢN DEMO',
          badgeLabelEn: 'D+1 · DEMO WALKTHROUGH',
          reasonVi: `Đã gửi Demo hơn 24 giờ — hỏi cảm nhận và mời chấm ghim góp ý trực tiếp.`,
          reasonEn: `Demo sent 24h+ ago — invite quick feedback pins.`,
          zaloScriptVi: `Chào ${client}, anh/chị đã kịp mở trải nghiệm thử bản Demo của ${brand}${dealUrl ? ` (${dealUrl})` : ''} chưa ạ? Anh/chị có thể chấm ghim góp ý trực tiếp ngay trên màn hình bản Demo, bên em sẽ tinh chỉnh lại trong ngày để anh/chị ưng ý nhất nhé!`,
          zaloScriptEn: `Hi ${client}, did you get a chance to explore the live Demo for ${brand}? Feel free to drop feedback pins directly on screen!`,
          dealUrl,
          priorityScore: 80,
        });
      }
    }
  }

  return tasks.sort((a, b) => b.priorityScore - a.priorityScore).slice(0, 12);
}

export function getFollowUpScript(task: FollowUpTaskItem, lang: Language): string {
  return lang === 'en' ? task.zaloScriptEn : task.zaloScriptVi;
}
