export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(200).json({
    success: true,
    message: 'newsletter ping ok',
    method: req.method || 'GET',
    time: new Date().toISOString()
  });
}
