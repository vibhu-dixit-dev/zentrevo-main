import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  if (!supabase) {
    return res.status(200).json({
      success: false,
      cloudConfigured: false,
      subscribers: [],
      message: 'Supabase is not configured on the server.'
    });
  }

  try {
    const { data, error } = await supabase
      .from('newsletter_subscribers')
      .select('*')
      .order('subscribed_at', { ascending: false });

    if (error) {
      return res.status(200).json({
        success: false,
        cloudConfigured: true,
        subscribers: [],
        message: error.message || 'Could not load newsletter subscribers.'
      });
    }

    const subscribers = Array.isArray(data) ? data : [];
    return res.status(200).json({
      success: true,
      cloudConfigured: true,
      count: subscribers.length,
      subscribers
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      subscribers: [],
      message: err.message || 'Failed to load newsletter subscribers.'
    });
  }
}
