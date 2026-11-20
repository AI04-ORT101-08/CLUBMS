// Drop-in replacement for denomailer's SMTPClient using nodemailer.
// denomailer mangled quoted-printable bodies (broken Vietnamese text in Gmail).
import nodemailer from "npm:nodemailer@6.9.14";

type Conn = { connection: { hostname: string; port: number; tls?: boolean; auth: { username: string; password: string } } };
type Msg = { from: string; to: string | string[]; subject: string; html?: string; content?: string; text?: string };

const toPlain = (html: string) =>
  html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ").replace(/\n\s+/g, "\n").trim();

export class SMTPClient {
  private t: ReturnType<typeof nodemailer.createTransport>;
  private user: string;
  constructor(cfg: Conn) {
    const c = cfg.connection;
    this.user = c.auth.username;
    this.t = nodemailer.createTransport({ host: c.hostname, port: c.port, secure: c.tls ?? c.port === 465, auth: { user: c.auth.username, pass: c.auth.password } });
  }
  async send(m: Msg) {
    const html = m.html;
    const text = m.text ?? (m.content && m.content !== "auto" ? m.content : html ? toPlain(html) : "");
    const from = m.from.includes("<") ? m.from : { name: "Mirai Japanese Club", address: m.from || this.user };
    await this.t.sendMail({ from, to: m.to, subject: m.subject, text, html, textEncoding: "base64" });
  }
  async close() { this.t.close(); }
}
