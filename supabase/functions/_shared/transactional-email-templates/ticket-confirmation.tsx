/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
  Hr,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = "MiraiJC"
const SITE_URL = "https://miraijc.id.vn"
const LOGO_URL = 'https://dzvfqvfqndajavhgyzod.supabase.co/storage/v1/object/public/email-assets/mirai-logo.jpg'

interface TicketConfirmationProps {
  userName?: string
  eventTitle?: string
  eventDate?: string
  eventLocation?: string
  quantity?: number
  totalAmount?: number
  paymentMethod?: string
  organizerName?: string
  organizerLogoUrl?: string
  tickets?: Array<{
    ticketCode: string
    viewUrl: string
  }>
}

const TicketConfirmationEmail = ({
  userName = 'Bạn',
  eventTitle = 'Sự kiện',
  eventDate = '',
  eventLocation = '',
  quantity = 1,
  totalAmount = 0,
  paymentMethod = 'sepay',
  organizerName = '',
  organizerLogoUrl = '',
  tickets = [],
}: TicketConfirmationProps) => (
  <Html lang="vi" dir="ltr">
    <Head />
    <Preview>Xác nhận vé - {eventTitle}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Img src={organizerLogoUrl || LOGO_URL} width="64" height="64" alt={organizerName || SITE_NAME} style={logo} />

        <Heading style={h1}>Xác nhận vé thành công!</Heading>

        <Text style={text}>
          Xin chào <strong>{userName}</strong>,
        </Text>
        <Text style={text}>
          Cảm ơn bạn đã đăng ký tham gia sự kiện <strong>{eventTitle}</strong>.
          {paymentMethod === 'manual' ? ' Vé đã được gửi thủ công bởi ban tổ chức.' : ' Thanh toán của bạn đã được xác nhận thành công!'}
        </Text>

        <Section style={infoBox}>
          <Text style={infoTitle}>Thông tin đơn hàng</Text>
          <Text style={infoRow}>
            <span style={infoLabel}>Sự kiện:</span> <strong>{eventTitle}</strong>
          </Text>
          {eventDate && (
            <Text style={infoRow}>
              <span style={infoLabel}>Thời gian:</span> {eventDate}
            </Text>
          )}
          {eventLocation && (
            <Text style={infoRow}>
              <span style={infoLabel}>Địa điểm:</span> {eventLocation}
            </Text>
          )}
          <Text style={infoRow}>
            <span style={infoLabel}>Số lượng vé:</span> <strong>{quantity}</strong>
          </Text>
          {paymentMethod !== 'manual' && (
            <Text style={infoRow}>
              <span style={infoLabel}>Tổng tiền:</span>{' '}
              <strong style={{ color: '#d94f4f' }}>{totalAmount.toLocaleString('vi-VN')}đ</strong>
            </Text>
          )}
        </Section>

        <Heading as="h2" style={h2}>Vé của bạn</Heading>
        <Text style={textSmall}>
          Dưới đây là {tickets.length} vé của bạn. Nhấn vào nút để xem đầy đủ thông tin vé.
        </Text>

        {tickets.map((ticket, idx) => (
          <Section key={idx} style={ticketCard}>
            <Text style={ticketLabel}>Vé {idx + 1} / {tickets.length}</Text>
            <Text style={ticketCode}>{ticket.ticketCode}</Text>
            <Button style={button} href={ticket.viewUrl}>
              Xem vé trực tuyến
            </Button>
            <Text style={ticketHint}>Link bảo mật - Chỉ xem được trên 1 thiết bị</Text>
          </Section>
        ))}

        <Section style={warningBox}>
          <Text style={warningTitle}>Lưu ý quan trọng</Text>
          <Text style={warningText}>• Vui lòng giữ lại email này hoặc truy cập link để xem vé khi check-in</Text>
          <Text style={warningText}>• Mỗi mã vé chỉ được sử dụng một lần</Text>
          <Text style={warningText}>• Đến đúng giờ để không bỏ lỡ sự kiện</Text>
        </Section>

        <Hr style={hr} />

        <Text style={text}>
          Bạn cũng có thể xem tất cả vé của mình tại{' '}
          <Link href={SITE_URL} style={link}>{SITE_URL}</Link>
        </Text>

        <Text style={footer}>
          Trân trọng,<br />
          <strong>Ban Tổ Chức {organizerName || SITE_NAME}</strong>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: TicketConfirmationEmail,
  subject: (data: Record<string, any>) =>
    `Vé sự kiện - ${data.eventTitle || 'Sự kiện'} (${data.tickets?.length || 1} vé)`,
  displayName: 'Xác nhận vé sự kiện',
  previewData: {
    userName: 'Nguyễn Văn A',
    eventTitle: 'Mirai Grand Prix 2026',
    eventDate: 'Thứ Bảy, 20 tháng 4, 2026 lúc 14:00',
    eventLocation: 'FPT University HCM',
    quantity: 2,
    totalAmount: 100000,
    paymentMethod: 'sepay',
    tickets: [
      { ticketCode: 'ABC1234', viewUrl: 'https://miraijc.id.vn/ticket-view/123?token=abc' },
      { ticketCode: 'DEF5678', viewUrl: 'https://miraijc.id.vn/ticket-view/456?token=def' },
    ],
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Be Vietnam Pro', Arial, sans-serif" }
const container = { padding: '20px 25px', maxWidth: '580px' }
const logo = { borderRadius: '50%', marginBottom: '16px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#1a1a1a', margin: '0 0 20px' }
const h2 = { fontSize: '18px', fontWeight: 'bold' as const, color: '#1a1a1a', margin: '30px 0 10px' }
const text = { fontSize: '14px', color: '#666666', lineHeight: '1.6', margin: '0 0 16px' }
const textSmall = { fontSize: '13px', color: '#888888', lineHeight: '1.5', margin: '0 0 20px' }
const link = { color: '#d94f4f', textDecoration: 'underline' }
const button = { backgroundColor: '#d94f4f', color: '#ffffff', fontSize: '14px', borderRadius: '12px', padding: '12px 24px', textDecoration: 'none', display: 'block' as const, textAlign: 'center' as const, margin: '12px 0 8px' }
const footer = { fontSize: '12px', color: '#999999', margin: '30px 0 0' }
const hr = { borderColor: '#eeeeee', margin: '24px 0' }

const infoBox = { backgroundColor: '#f8f9fa', borderRadius: '8px', padding: '16px 20px', margin: '20px 0' }
const infoTitle = { fontSize: '15px', fontWeight: 'bold' as const, color: '#333333', margin: '0 0 12px' }
const infoRow = { fontSize: '14px', color: '#555555', margin: '0 0 6px', lineHeight: '1.5' }
const infoLabel = { color: '#888888' }

const ticketCard = { border: '2px solid #e5e7eb', borderRadius: '12px', padding: '20px', margin: '12px 0', textAlign: 'center' as const }
const ticketLabel = { fontSize: '12px', color: '#888888', margin: '0 0 8px', textTransform: 'uppercase' as const, letterSpacing: '1px' }
const ticketCode = { fontSize: '32px', fontWeight: 'bold' as const, fontFamily: 'monospace', color: '#d94f4f', letterSpacing: '3px', margin: '0 0 4px' }
const ticketHint = { fontSize: '11px', color: '#aaaaaa', margin: '0' }

const warningBox = { backgroundColor: '#fff8e1', border: '1px solid #ffe082', borderRadius: '8px', padding: '16px 20px', margin: '24px 0' }
const warningTitle = { fontSize: '14px', fontWeight: 'bold' as const, color: '#856404', margin: '0 0 8px' }
const warningText = { fontSize: '13px', color: '#856404', margin: '0 0 4px', lineHeight: '1.5' }
