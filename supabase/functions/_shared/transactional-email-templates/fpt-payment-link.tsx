/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'MiraiJC'

interface FptPaymentLinkProps {
  studentName?: string
  mssv?: string
  className?: string
  khoa?: string
  email?: string
  eventTitle?: string
  eventDate?: string
  eventLocation?: string
  formattedPrice?: string
  paymentUrl?: string
}

const FptPaymentLinkEmail = ({
  studentName = 'Bạn',
  mssv = '',
  className = '',
  khoa = '',
  email = '',
  eventTitle = '',
  eventDate = '',
  eventLocation = '',
  formattedPrice = '',
  paymentUrl = '#',
}: FptPaymentLinkProps) => (
  <Html lang="vi" dir="ltr">
    <Head />
    <Preview>Vé SV FPT đã được duyệt - Thanh toán ngay</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={h1}>🎓 Vé SV FPT đã được duyệt</Heading>
        </Section>
        <Section style={content}>
          <Text style={text}>Xin chào <strong>{studentName}</strong>,</Text>
          <Text style={text}>
            Đơn đăng ký vé SV FPT (trả phí) của bạn đã được duyệt. Vui lòng thanh toán để nhận vé.
          </Text>

          <Section style={infoBox}>
            <Heading as="h3" style={h3}>{eventTitle}</Heading>
            {eventDate ? <Text style={infoText}>🗓️ {eventDate}</Text> : null}
            {eventLocation ? <Text style={infoText}>📍 {eventLocation}</Text> : null}
            <Text style={infoText}>
              Sinh viên: <strong>{studentName}</strong> ({mssv} • {className} • {khoa})
            </Text>
            <Text style={infoText}>Email: {email}</Text>
            <Text style={priceLabel}>Tổng thanh toán:</Text>
            <Text style={price}>{formattedPrice}</Text>
          </Section>

          <Section style={{ textAlign: 'center', margin: '28px 0' }}>
            <Button href={paymentUrl} style={button}>💳 Thanh toán ngay</Button>
          </Section>

          <Text style={smallText}>
            Hoặc mở link sau trên trình duyệt:<br />
            <a href={paymentUrl} style={linkStyle}>{paymentUrl}</a>
          </Text>

          <Text style={footer}>Email tự động từ {SITE_NAME} — vui lòng không trả lời.</Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: FptPaymentLinkEmail,
  subject: (data: Record<string, any>) =>
    `[Mirai JC] Link thanh toán vé SV FPT - ${data?.eventTitle ?? ''}`,
  displayName: 'FPT payment link',
  previewData: {
    studentName: 'Nguyễn Văn A',
    mssv: 'HE000000',
    className: 'SE1900',
    khoa: 'K19',
    email: 'student@fpt.edu.vn',
    eventTitle: 'Sự kiện thử',
    eventDate: 'Thứ Bảy, 18 tháng 5 năm 2026 lúc 19:00',
    eventLocation: 'Hội trường FPT',
    formattedPrice: '120.000 ₫',
    paymentUrl: 'https://miraijc.id.vn/payment/fpt/sample',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif' }
const container = { maxWidth: '600px', margin: '0 auto', padding: '20px' }
const header = { background: 'linear-gradient(135deg,#f59e0b 0%,#d97706 100%)', padding: '30px', borderRadius: '12px 12px 0 0', textAlign: 'center' as const }
const h1 = { color: '#ffffff', margin: 0, fontSize: '22px' }
const content = { background: '#ffffff', padding: '30px', borderRadius: '0 0 12px 12px', border: '1px solid #f1f1f1', borderTop: 'none' }
const text = { color: '#333', fontSize: '15px', lineHeight: '1.6', margin: '0 0 12px' }
const infoBox = { background: '#fffbeb', padding: '20px', borderRadius: '8px', margin: '20px 0', borderLeft: '4px solid #f59e0b' }
const h3 = { margin: '0 0 10px 0', color: '#333', fontSize: '16px' }
const infoText = { margin: '4px 0', color: '#666', fontSize: '13px' }
const priceLabel = { margin: '14px 0 4px 0', color: '#666', fontSize: '13px' }
const price = { margin: 0, fontSize: '28px', fontWeight: 'bold', color: '#d97706' }
const button = { background: '#f59e0b', color: '#ffffff', padding: '14px 28px', borderRadius: '8px', textDecoration: 'none', fontWeight: 'bold', fontSize: '15px' }
const smallText = { color: '#666', fontSize: '13px', lineHeight: '1.6' }
const linkStyle = { color: '#d97706', wordBreak: 'break-all' as const }
const footer = { color: '#999', fontSize: '12px', marginTop: '30px' }