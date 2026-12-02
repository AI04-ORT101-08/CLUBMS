// Email clients cannot inherit the application's CSS variables.
const emailTheme = {
  surface: 'hsl(0, 0%, 100%)',
  ink: 'hsl(22, 15%, 15%)',
  muted: 'hsl(25, 10%, 40%)',
  border: 'hsl(36, 30%, 89%)',
};

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char] ?? char));

export function buildClubEmail(body: string) {
  const content = escapeHtml(body).replace(/\r\n?/g, '\n').replace(/\n/g, '<br>');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:${emailTheme.surface};color:${emailTheme.ink};font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:28px 20px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;">
<tr><td style="font-size:14px;font-weight:600;padding-bottom:20px;border-bottom:1px solid ${emailTheme.border};">Mirai Japanese Club</td></tr>
<tr><td style="padding:24px 0 28px;font-size:16px;line-height:1.7;overflow-wrap:anywhere;word-break:break-word;">${content}</td></tr>
<tr><td style="border-top:1px solid ${emailTheme.border};padding-top:16px;color:${emailTheme.muted};font-size:12px;line-height:1.6;">CLB Mirai JC</td></tr>
</table></td></tr></table></body></html>`;
}