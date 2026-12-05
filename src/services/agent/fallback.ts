/**
 * Mandatory 100% Deterministic Graceful Fallback Engine (Web-Standards Pure)
 * Zero LLM / Zero Node.js dependencies.
 *
 * Triggered automatically whenever:
 *  - Edge Timeout Guard (> 3000ms) aborts upstream Gemini call
 *  - Gemini returns HTTP 429 / 5xx / network error
 *  - Gemini returns malformed JSON failing strict runtime schema validation
 *  - GEMINI_API_KEY is not configured
 *
 * Always guarantees a valid schema-compliant structured payload with `degradedMode: true`.
 */

import type {
  AgencyOpsCopilotOutput,
  CrmCareDraftOutput,
  EdgeAgentStructuredOutput,
  EdgeAgentTaskId,
  LeadTriageOutput,
  PinClusterSummaryOutput,
  SeoCopyDraftOutput,
} from './schemas.ts';

function extractKeywords(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const unique: string[] = [];
  for (const t of tokens) {
    if (!unique.includes(t)) unique.push(t);
    if (unique.length >= 6) break;
  }
  return unique.length > 0 ? unique : ['thiet-ke-web', 'webapp', 'demo-0d'];
}

export function executeDeterministicFallback(
  taskId: EdgeAgentTaskId,
  prompt: string,
  context: Record<string, unknown>,
  toolsCollectedData: Array<{ toolName: string; data?: Record<string, unknown> }> = []
): EdgeAgentStructuredOutput {
  const lower = prompt.toLowerCase();
  const compactPrompt = prompt.trim().slice(0, 220);

  switch (taskId) {
    case 'lead_triage': {
      const hasComplexSignals =
        /(webapp|erp|crm|pos|thanh toán|stripe|vietqr|hệ thống|tích hợp|app|portal|đa vai trò)/i.test(
          lower
        );
      const hasUrgency = /(gấp|tuần này|ngay|urgent|asap|trong 1 tuần|khai trương)/i.test(lower);
      const hasSpamSignals = /(http:\/\/.*http:\/\/|viagra|casino|crypto giveaway|test12345)/i.test(
        lower
      );

      let score = 62;
      if (prompt.length >= 80) score += 12;
      if (hasComplexSignals) score += 14;
      if (hasUrgency) score += 8;
      if (hasSpamSignals) score = 18;
      score = Math.max(0, Math.min(100, score));

      const tier: LeadTriageOutput['tier'] = score >= 78 ? 'A' : score >= 50 ? 'B' : 'C';
      const recommendedPackage: LeadTriageOutput['recommendedPackage'] = hasComplexSignals
        ? 'enterprise'
        : score >= 68
          ? 'growth'
          : 'starter';

      const result: LeadTriageOutput = {
        tier,
        score,
        spamRisk: hasSpamSignals ? 'high' : prompt.length < 25 ? 'medium' : 'low',
        recommendedPackage,
        estimatedBudgetBand:
          recommendedPackage === 'enterprise'
            ? '25M - 60M VND'
            : recommendedPackage === 'growth'
              ? '12M - 24M VND'
              : '6M - 12M VND',
        normalizedSummary: `[Rule-Based Triage] ${compactPrompt || 'Yêu cầu thiết kế Website/WebApp mới.'}`,
        nextActions: [
          'Liên hệ xác nhận phạm vi cốt lõi qua Zalo trong vòng 2 giờ.',
          'Khởi tạo bản Demo giao diện tương tác 0đ gửi khách trải nghiệm trực tiếp.',
          'Chốt lộ trình triển khai & quyền sở hữu mã nguồn qua Deal Room 1-Link.',
        ],
      };
      return result;
    }

    case 'seo_copy_draft': {
      const topic = String(context.topic || compactPrompt || 'Thiết kế Website & WebApp Chuyên nghiệp').slice(
        0,
        58
      );
      const keywordsVi = extractKeywords(prompt);
      const result: SeoCopyDraftOutput = {
        titleVi: `${topic} — Demo 0đ Chuẩn Tốc Độ | ytuongkh.duyvo.win`.slice(0, 65),
        titleEn: `${topic} — Free Interactive Demo & Fullstack Build`.slice(0, 65),
        descriptionVi: `Giải pháp ${topic} tối ưu trải nghiệm di động, tốc độ tải nhanh trên Cloudflare Edge, nhận bản Demo chạy thật 0đ trước khi chốt triển khai.`.slice(
          0,
          158
        ),
        descriptionEn: `Fullstack ${topic} engineered for mobile speed and SEO visibility on Cloudflare Edge, with a free interactive Demo before commitment.`.slice(
          0,
          158
        ),
        keywordsVi,
        faqPair: {
          questionVi: `Triển khai ${topic} có được xem bản Demo trước không?`,
          answerVi:
            'Có. Đội ngũ kỹ sư dựng sẵn bản Demo tương tác 0đ trong 24–48 giờ để bạn bấm thử trực tiếp trên điện thoại và máy tính trước khi ký hợp đồng.',
          questionEn: `Can I preview an interactive Demo for ${topic} first?`,
          answerEn:
            'Yes. Our fullstack team builds a free interactive Demo within 24–48 hours so you can test the flow on mobile and desktop before committing.',
        },
      };
      return result;
    }

    case 'pin_cluster_summary': {
      const lines = prompt
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l.length > 3);
      const items = lines.length > 0 ? lines.slice(0, 5) : [compactPrompt || 'Tinh chỉnh giao diện theo góp ý khách hàng'];

      const result: PinClusterSummaryOutput = {
        totalClusters: items.length,
        priorityLevel: /(lỗi|crash|không bấm được|vỡ giao diện|tràn)/i.test(lower)
          ? 'high'
          : 'medium',
        executiveSummary: `Đã gom tự động ${items.length} nhóm góp ý bằng bộ phân loại Code thuần để chuyển ngay sang kỹ sư triển khai.`,
        actionableTasks: items.map((line, index) => ({
          area: /(mobile|điện thoại|nút|menu|header)/i.test(line)
            ? 'Mobile Responsive UI'
            : /(màu|font|ảnh|banner)/i.test(line)
              ? 'Visual & Branding'
              : `Module #${index + 1}`,
          severity: index === 0 ? 'p1' : 'p2',
          taskTitle: line.slice(0, 90),
          acceptanceCriteria: 'Kiểm chứng hiển thị chuẩn 375px–1440px, không tràn chữ, pass build & lint.',
        })),
      };
      return result;
    }

    case 'crm_care_draft': {
      const clientName = String(context.clientName || 'Anh/Chị').trim();
      const projectName = String(context.projectName || 'dự án Website/WebApp').trim();
      const result: CrmCareDraftOutput = {
        channel: 'zalo',
        tone: 'warm_professional',
        subject: `Cập nhật tiến độ & hỗ trợ tối ưu ${projectName}`,
        messageVi: `Chào ${clientName}, đội ngũ kỹ thuật gửi lời hỏi thăm tình hình vận hành ${projectName} thời gian qua. Nếu ${clientName} cần tinh chỉnh thêm giao diện điện thoại, bổ sung tính năng mới hoặc kiểm tra tốc độ tải trang, cứ nhắn lại tại đây để bên em hỗ trợ ngay nhé!`,
        messageEn: `Hi ${clientName}, checking in on how ${projectName} has been performing lately. If you'd like any mobile polish, new feature additions, or a quick speed checkup, just reply here and our team will assist right away.`,
        suggestedNextCareDays: 14,
      };
      return result;
    }

    case 'agency_ops_copilot':
    default: {
      const dataPoints: string[] = [];
      for (const tool of toolsCollectedData) {
        dataPoints.push(`${tool.toolName}: ${JSON.stringify(tool.data || {}).slice(0, 140)}`);
      }
      if (dataPoints.length === 0) {
        dataPoints.push('Chạy ở chế độ Code Thuần dự phòng (Deterministic Fallback — 0 token).');
      }

      const result: AgencyOpsCopilotOutput = {
        objective: compactPrompt || 'Rà soát vận hành dự án & đề xuất hành động ưu tiên',
        executiveBrief:
          'Hệ thống đang chạy ở chế độ dự phòng Code Thuần (degradedMode: true) để đảm bảo phản hồi tức thì trong ngưỡng 3000ms mà không gián đoạn luồng quản trị.',
        riskLevel: 'low',
        recommendedSteps: [
          {
            step: 1,
            owner: 'admin',
            action: 'Kiểm tra các hồ sơ Lead Tier A mới và dự án CRM đến hạn chăm sóc.',
            expectedOutcome: 'Không bỏ sót khách hàng tiềm năng trong khung 24 giờ.',
          },
          {
            step: 2,
            owner: 'devops',
            action: 'Rà soát kết quả SEO Audit 100 điểm và trạng thái đồng bộ KV/D1 trên Cloudflare Edge.',
            expectedOutcome: 'Đảm bảo thời gian phản hồi First-Byte ổn định và chuẩn chỉ mục.',
          },
          {
            step: 3,
            owner: 'sales',
            action: 'Gửi link Deal Room 1-Link hoặc Demo tương tác 0đ cho khách đang chờ duyệt.',
            expectedOutcome: 'Tăng tỷ lệ chốt cọc ngay trên cùng một luồng khép kín.',
          },
        ],
        referencedDataPoints: dataPoints,
      };
      return result;
    }
  }
}
