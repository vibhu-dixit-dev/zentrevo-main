import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';
import { readNewsletterSettings, writeNewsletterSettings } from './settings.js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function collectRecipients() {
  const emailMap = new Map();
  if (!supabase) return [];

  // Treat missing/null is_active as active (older rows may not have the flag set)
  try {
    const { data: subData } = await supabase
      .from('newsletter_subscribers')
      .select('email, name, is_active');

    if (Array.isArray(subData)) {
      for (const item of subData) {
        if (item.is_active === false) continue;
        const cleanEmail = String(item.email || '').trim().toLowerCase();
        if (!cleanEmail.includes('@') || cleanEmail.includes('zentrevo.in')) continue;
        const rawName = String(item.name || '').trim();
        const genericNames = new Set(['journal subscriber', 'traveler', 'traveller', 'patron', 'valued guest']);
        emailMap.set(cleanEmail, {
          email: cleanEmail,
          name: rawName && !genericNames.has(rawName.toLowerCase()) ? rawName : ''
        });
      }
    }
  } catch (err) {
    console.warn('Cron newsletter_subscribers read notice:', err?.message || err);
  }

  try {
    const { data: inqData } = await supabase
      .from('inquiries')
      .select('email, name, newsletter_subscribed');

    if (Array.isArray(inqData)) {
      for (const item of inqData) {
        if (item.newsletter_subscribed === false) continue;
        const cleanEmail = String(item.email || '').trim().toLowerCase();
        if (!cleanEmail.includes('@') || cleanEmail.includes('zentrevo.in')) continue;
        if (!emailMap.has(cleanEmail) || (!emailMap.get(cleanEmail).name && item.name)) {
          emailMap.set(cleanEmail, {
            email: cleanEmail,
            name: item.name ? String(item.name).trim() : ''
          });
        }
      }
    }
  } catch (err) {
    console.warn('Cron inquiries read notice:', err?.message || err);
  }

  return Array.from(emailMap.values());
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    // Optional Vercel Cron protection — only enforce when CRON_SECRET is configured
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const auth = String(req.headers?.authorization || '');
      const forceQuery = req.query?.force === 'true';
      if (!forceQuery && auth !== `Bearer ${cronSecret}`) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized cron request.'
        });
      }
    }

    const { settings } = await readNewsletterSettings();
    const forceRun = req.query?.force === 'true';
    const now = new Date();
    const currentDay = WEEKDAYS[now.getUTCDay()];
    const currentHour = now.getUTCHours();
    const currentSlot = now.toISOString().slice(0, 10);

    const targetDay = settings?.schedule?.day || 'Monday';
    const rawTime = String(settings?.schedule?.time || '10:00');
    const targetHour = Math.min(23, Math.max(0, parseInt(rawTime.split(':')[0], 10) || 10));

    // Hobby plan: vercel.json registers one daily cron per UTC hour (0..23).
    // Admin day + hour are enforced here so schedule changes work without redeploying cron expressions.

    if (!forceRun) {
      if (currentDay !== targetDay) {
        return res.status(200).json({
          success: true,
          skipped: true,
          message: `Skipped: current UTC day ${currentDay} != scheduled ${targetDay}.`
        });
      }

      if (currentHour !== targetHour) {
        return res.status(200).json({
          success: true,
          skipped: true,
          message: `Skipped: current UTC hour ${currentHour}:00 != scheduled ${String(targetHour).padStart(2, '0')}:00.`
        });
      }

      if (settings.lastSentSlot === currentSlot) {
        return res.status(200).json({
          success: true,
          skipped: true,
          message: `Skipped: already dispatched for date ${currentSlot}.`
        });
      }
    }

    const smtpHost = process.env.SMTP_HOST || 'smtpout.secureserver.net';
    const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);
    const smtpSecure = process.env.SMTP_SECURE !== 'false';
    const smtpUser = process.env.SMTP_USER || 'contact@zentrevo.in';
    const smtpPass = process.env.SMTP_PASS || '';

    if (!smtpPass) {
      return res.status(200).json({
        success: false,
        skipped: true,
        message: 'Cron skipped: SMTP_PASS is not configured in production env.'
      });
    }

    const recipients = await collectRecipients();
    if (recipients.length === 0) {
      return res.status(200).json({
        success: true,
        skipped: true,
        count: 0,
        message: 'Cron completed: No active subscribers found.'
      });
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: { user: smtpUser, pass: smtpPass },
      tls: { rejectUnauthorized: true }
    });

    const generateWeeklyHtml = (greeting, recipientEmail = '') => {
      const unsubscribeUrl = recipientEmail
        ? `https://www.zentrevo.in/api/newsletter?action=unsubscribe&email=${encodeURIComponent(recipientEmail)}`
        : 'https://www.zentrevo.in/api/newsletter?action=unsubscribe';
      return `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background-color:#050b18;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#050b18;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background-color:#0b1528;border:1px solid rgba(217,119,6,0.35);border-radius:24px;overflow:hidden;">
          <tr>
            <td style="padding:40px 36px;text-align:center;background:linear-gradient(180deg,#0e1c38 0%,#0b1528 100%);">
              <span style="font-size:10px;text-transform:uppercase;letter-spacing:4px;color:#f59e0b;font-weight:700;">The Private Journal • Weekly Dispatch</span>
              <h1 style="font-size:24px;font-weight:700;color:#ffffff;margin:10px 0;">New Secret Sanctuaries & Pacing Notes</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:36px;line-height:1.75;font-size:14px;color:#d1d5db;">
              <p style="font-weight:600;color:#ffffff;">${greeting}</p>
              <p>Welcome to this week's editorial dispatch from Zentrevo. Our private journey architects have curated three new high-altitude sanctuaries and private coastal estates for your upcoming calendar.</p>
              <div style="text-align:center;padding:24px 0;">
                <a href="https://www.zentrevo.in/#stories" style="background:linear-gradient(90deg,#f59e0b,#fbbf24);color:#050b18;text-decoration:none;padding:12px 30px;border-radius:9999px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;display:inline-block;">Read Weekly Field Notes</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;text-align:center;font-size:11px;color:#6b7280;background-color:#070e1c;">
              <p style="margin:0 0 8px;">ZENTREVO Private Travel Co. • contact@zentrevo.in</p>
              <p style="margin:0;"><a href="${unsubscribeUrl}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe from Weekly Dispatches</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
    };

    let count = 0;
    const failures = [];
    for (const recipient of recipients) {
      try {
        const rawName = recipient.name;
        const greeting =
          rawName && rawName.toLowerCase() !== 'valued guest' && rawName.toLowerCase() !== 'patron'
            ? `Dear ${rawName},`
            : 'Dear Traveller,';

        await transporter.sendMail({
          from: `"Zentrevo Private Journal" <${smtpUser}>`,
          to: recipient.email,
          subject: 'Zentrevo Private Journal: Weekly Field Notes & Secret Sanctuaries',
          html: generateWeeklyHtml(greeting, recipient.email)
        });
        count++;
      } catch (err) {
        failures.push(recipient.email);
        console.warn(`Cron dispatch failed to ${recipient.email}:`, err.message);
      }
    }

    if (count > 0) {
      await writeNewsletterSettings({
        sentCount: (settings.sentCount || 0) + count,
        lastSentSlot: currentSlot
      });
    }

    return res.status(200).json({
      success: count > 0,
      count,
      recipientTotal: recipients.length,
      failed: failures.length,
      forced: forceRun,
      message:
        count > 0
          ? `Cron executed: ${count} emails dispatched.`
          : `Cron finished with 0 sends (${failures.length} failures of ${recipients.length} recipients).`
    });
  } catch (error) {
    console.error('Cron job error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
