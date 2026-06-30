import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

let transporterPromise: Promise<Transporter> | null = null;

// Resolves a transporter once: real SMTP if configured, otherwise an Ethereal
// test account (dev) where messages aren't really delivered but get a preview URL.
async function getTransporter(): Promise<Transporter> {
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    if (env.smtpHost && env.smtpUser) {
      console.log(`📧 SMTP configured via ${env.smtpHost}`);
      return nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpPort === 465,
        auth: { user: env.smtpUser, pass: env.smtpPass },
      });
    }

    const test = await nodemailer.createTestAccount();
    console.log(
      `📧 No SMTP env set — using Ethereal test account (${test.user}). ` +
        `Emails are previewable, not really delivered.`
    );
    return nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: test.user, pass: test.pass },
    });
  })();

  return transporterPromise;
}

export interface SendMailResult {
  ok: boolean;
  previewUrl?: string;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<SendMailResult> {
  try {
    const transporter = await getTransporter();
    const info = await transporter.sendMail({ from: env.smtpFrom, ...opts });
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    if (previewUrl) console.log('📧 Email preview URL:', previewUrl);
    return { ok: true, previewUrl };
  } catch (err) {
    console.error('📧 Email send failed:', (err as Error).message);
    return { ok: false };
  }
}

// ---- Branded templates -----------------------------------------------------

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f5f6f7;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a">
    <div style="max-width:520px;margin:0 auto;padding:24px">
      <div style="font-size:20px;font-weight:800;margin-bottom:16px">property<span style="color:#ef4136">finder</span></div>
      <div style="background:#fff;border:1px solid #e6e8eb;border-radius:12px;padding:28px">
        <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
        ${body}
      </div>
      <p style="color:#6b7280;font-size:12px;margin-top:16px">© ${new Date().getFullYear()} Property Portal. UAE's trusted property portal.</p>
    </div>
  </body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:#ef4136;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">${label}</a>`;
}

export function sendPasswordResetEmail(to: string, resetUrl: string) {
  return sendMail({
    to,
    subject: 'Reset your Property Portal password',
    text: `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    html: layout(
      'Reset your password',
      `<p style="color:#6b7280;line-height:1.6">We received a request to reset your password. Click the button below to choose a new one. This link expires in <strong>1 hour</strong>.</p>
       <p style="margin:24px 0">${button(resetUrl, 'Reset password')}</p>
       <p style="color:#6b7280;font-size:13px">If you didn't request this, you can safely ignore this email.</p>
       <p style="color:#9ca3af;font-size:12px;word-break:break-all">Or paste this link: ${resetUrl}</p>`
    ),
  });
}

export function sendVerificationEmail(to: string, verifyUrl: string) {
  return sendMail({
    to,
    subject: 'Verify your email — Property Portal',
    text: `Confirm your email: ${verifyUrl}`,
    html: layout(
      'Confirm your email',
      `<p style="color:#6b7280;line-height:1.6">Welcome! Please confirm your email address to secure your account and start receiving alerts.</p>
       <p style="margin:24px 0">${button(verifyUrl, 'Verify email')}</p>
       <p style="color:#9ca3af;font-size:12px;word-break:break-all">Or paste this link: ${verifyUrl}</p>`
    ),
  });
}

export function sendWelcomeEmail(
  to: string,
  name: string,
  role: 'user' | 'agent' | 'admin'
) {
  const isAgent = role === 'agent' || role === 'admin';
  const cta = isAgent
    ? button(`${env.clientUrl}/dashboard/listings`, 'Go to your dashboard')
    : button(`${env.clientUrl}/search`, 'Start exploring properties');
  const perks = isAgent
    ? `<li>List and manage your properties with photos</li>
       <li>Receive and track buyer & tenant enquiries</li>
       <li>Showcase your profile to thousands of seekers</li>`
    : `<li>Save your favourite properties</li>
       <li>Set up search alerts for new listings</li>
       <li>Contact verified agents directly</li>`;

  return sendMail({
    to,
    subject: 'Welcome to Property Portal 🏡',
    text: `Hi ${name}, welcome to Property Portal! Start here: ${env.clientUrl}`,
    html: layout(
      `Welcome, ${name}! 🎉`,
      `<p style="color:#6b7280;line-height:1.6">Thanks for joining Property Portal — the UAE's trusted property marketplace. Here's what you can do:</p>
       <ul style="color:#6b7280;line-height:1.8;padding-left:18px">${perks}</ul>
       <p style="margin:24px 0">${cta}</p>
       <p style="color:#9ca3af;font-size:12px">Happy house hunting across Dubai, Abu Dhabi, Sharjah and beyond.</p>`
    ),
  });
}

export interface AlertMatch {
  title: string;
  slug: string;
  price: number;
  priceFrequency?: 'yearly' | 'monthly';
  beds: number;
  baths: number;
  areaSqft: number;
  image?: string;
  city: string;
  community: string;
}

function formatAed(n: number): string {
  return `AED ${n.toLocaleString('en-AE')}`;
}

function propertyRow(p: AlertMatch): string {
  const url = `${env.clientUrl}/property/${p.slug}`;
  const freq = p.priceFrequency ? `/${p.priceFrequency === 'yearly' ? 'yr' : 'mo'}` : '';
  const img =
    p.image ||
    'https://placehold.co/120x90/eef0f2/9ca3af?text=Property';
  return `<a href="${url}" style="display:block;text-decoration:none;color:inherit;border:1px solid #e6e8eb;border-radius:10px;overflow:hidden;margin-bottom:12px">
      <table style="width:100%;border-collapse:collapse"><tr>
        <td style="width:120px;vertical-align:top"><img src="${img}" width="120" height="90" style="display:block;object-fit:cover;width:120px;height:90px" alt=""/></td>
        <td style="padding:10px 12px;vertical-align:top">
          <div style="font-weight:700;color:#ef4136;font-size:15px">${formatAed(p.price)}${freq}</div>
          <div style="font-weight:600;font-size:14px;margin:2px 0;color:#1a1a1a">${p.title}</div>
          <div style="color:#6b7280;font-size:13px">${p.community}, ${p.city}</div>
          <div style="color:#6b7280;font-size:12px;margin-top:4px">${p.beds} bed · ${p.baths} bath · ${p.areaSqft.toLocaleString()} sqft</div>
        </td>
      </tr></table>
    </a>`;
}

export function sendAlertDigestEmail(
  to: string,
  alertName: string,
  searchUrl: string,
  properties: AlertMatch[]
) {
  const count = properties.length;
  return sendMail({
    to,
    subject: `${count} new ${count === 1 ? 'listing' : 'listings'} for "${alertName}"`,
    text: `${count} new listings match your saved search "${alertName}": ${searchUrl}`,
    html: layout(
      `${count} new ${count === 1 ? 'match' : 'matches'} for your search`,
      `<p style="color:#6b7280;line-height:1.6">New listings just went live that match your saved search <strong style="color:#1a1a1a">"${alertName}"</strong>.</p>
       <div style="margin:18px 0">${properties.map(propertyRow).join('')}</div>
       <p style="margin:8px 0 20px">${button(searchUrl, 'View all matches')}</p>
       <p style="color:#9ca3af;font-size:12px">You're receiving this because you saved this search. Manage your alerts in your account.</p>`
    ),
  });
}

export function sendLeadNotificationEmail(
  to: string,
  lead: { name: string; phone: string; email?: string; message?: string },
  propertyTitle?: string
) {
  return sendMail({
    to,
    subject: `New enquiry${propertyTitle ? ` for "${propertyTitle}"` : ''}`,
    text: `New lead from ${lead.name} (${lead.phone}). ${lead.message ?? ''}`,
    html: layout(
      'You have a new enquiry',
      `${propertyTitle ? `<p style="color:#6b7280">Property: <strong style="color:#1a1a1a">${propertyTitle}</strong></p>` : ''}
       <table style="width:100%;font-size:14px;margin-top:8px">
         <tr><td style="color:#6b7280;padding:4px 0">Name</td><td style="font-weight:600">${lead.name}</td></tr>
         <tr><td style="color:#6b7280;padding:4px 0">Phone</td><td style="font-weight:600">${lead.phone}</td></tr>
         ${lead.email ? `<tr><td style="color:#6b7280;padding:4px 0">Email</td><td style="font-weight:600">${lead.email}</td></tr>` : ''}
       </table>
       ${lead.message ? `<p style="margin-top:12px;color:#6b7280">"${lead.message}"</p>` : ''}
       <p style="margin-top:20px">${button(`${env.clientUrl}/dashboard/leads`, 'View in dashboard')}</p>`
    ),
  });
}
