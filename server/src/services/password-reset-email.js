const SUBJECT = 'Atur ulang kata sandi akun SIPKITA';
const COLORS = Object.freeze({
  brand: '#3b6fdf', brandPressed: '#2f5fc3', canvas: '#f8fafc', line: '#e2e8f0',
  ink: '#0f172a', secondary: '#475569', muted: '#64748b', footer: '#94a3b8',
  warningText: '#92400e', warningSoft: '#fef3c7',
});
const FONT = "Inter,'Segoe UI',Arial,sans-serif";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function buildResetLink(resetUrl, token) {
  if (!resetUrl) return null;
  const url = new URL(resetUrl);
  url.searchParams.set('token', token);
  return url.toString();
}

function buildText({ link, token, expiresMinutes }) {
  return [
    'Permintaan untuk mengatur ulang kata sandi akun SIPKITA telah diterima.',
    link ? `Buka tautan berikut untuk membuat kata sandi baru: ${link}` : `Token reset: ${token}`,
    `${link ? 'Tautan' : 'Token'} berlaku selama ${expiresMinutes} menit dan hanya dapat digunakan satu kali.`,
    'Abaikan email ini jika Anda tidak meminta reset kata sandi. Kata sandi Anda tidak akan berubah.',
  ].join('\n\n');
}

function buildAction({ link, token }) {
  if (!link) {
    return `<p style="margin:20px 0 8px;font-size:14px;color:${COLORS.secondary}">Gunakan token berikut pada halaman atur ulang kata sandi:</p>
      <p style="margin:0 0 20px;padding:12px 14px;border:1px solid ${COLORS.line};border-radius:8px;background:${COLORS.canvas};font-family:Consolas,monospace;font-size:14px;color:${COLORS.ink};word-break:break-all">${escapeHtml(token)}</p>`;
  }
  const href = escapeHtml(link);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="background:${COLORS.brand};border-radius:8px">
        <a href="${href}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none">Atur ulang kata sandi</a>
      </td></tr></table>
      <p style="margin:18px 0 0;font-size:12px;line-height:19px;color:${COLORS.muted}">Jika tombol tidak berfungsi, salin tautan berikut ke browser:<br>
        <a href="${href}" style="color:${COLORS.brandPressed};word-break:break-all">${href}</a></p>`;
}

function buildHtml({ link, token, expiresMinutes }) {
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${SUBJECT}</title></head>
<body style="margin:0;padding:0;background:${COLORS.canvas};font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.canvas}"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%">
    <tr><td style="background:${COLORS.brand};border-radius:14px 14px 0 0;padding:20px 28px;color:#ffffff">
      <div style="font-size:18px;font-weight:800">SIPKITA</div>
      <div style="font-size:11px;font-weight:600;letter-spacing:1px">SISTEM INFORMASI AKADEMIK · KP · ISCP · TA</div>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${COLORS.line};border-top:0;border-radius:0 0 14px 14px;padding:28px">
      <h1 style="margin:0;font-size:20px;font-weight:700;color:${COLORS.ink}">Atur ulang kata sandi Anda</h1>
      <p style="margin:12px 0 0;font-size:14px;line-height:22px;color:${COLORS.secondary}">Kami menerima permintaan untuk mengatur ulang kata sandi akun SIPKITA yang terhubung dengan email ini.</p>
      ${buildAction({ link, token })}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;background:${COLORS.warningSoft};border-radius:8px"><tr>
        <td style="padding:12px 14px;font-size:13px;line-height:20px;color:${COLORS.warningText}">${link ? 'Tautan' : 'Token'} berlaku <b>${escapeHtml(expiresMinutes)} menit</b> dan hanya dapat digunakan <b>satu kali</b>.</td>
      </tr></table>
      <hr style="border:0;border-top:1px solid ${COLORS.line};margin:22px 0">
      <p style="margin:0;font-size:12px;line-height:19px;color:${COLORS.muted}"><b style="color:${COLORS.ink}">Tidak merasa meminta?</b> Abaikan email ini. Kata sandi Anda tidak akan berubah sampai kata sandi baru disimpan. SIPKITA tidak pernah meminta kata sandi Anda.</p>
    </td></tr>
    <tr><td style="padding:16px 8px;text-align:center;font-size:11px;line-height:17px;color:${COLORS.footer}">Email otomatis dari SIPKITA · Program Studi Sistem Informasi.<br>Mohon tidak membalas email ini.</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

/** Menyusun email reset kata sandi (teks polos sebagai cadangan dan HTML). */
export function buildPasswordResetEmail({ resetUrl, token, expiresMinutes }) {
  const content = { link: buildResetLink(resetUrl, token), token, expiresMinutes };
  return { subject: SUBJECT, text: buildText(content), html: buildHtml(content) };
}
