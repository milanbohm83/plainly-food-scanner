// Shared ingredients store for Plainly (Vercel Blob, private).
// GET  /api/ingredients?code=123  -> saved record or 404
// POST /api/ingredients {code,text,name,thumb} -> saves/overwrites the record
import { put, get } from '@vercel/blob';

const validCode = c => /^\d{6,14}$/.test(c || '');
const path = code => `ingredients/${code}.json`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const code = String(req.query.code || '');
      if (!validCode(code)) return res.status(400).json({ error: 'Invalid barcode' });
      const r = await get(path(code), { access: 'private' });
      if (!r || r.statusCode !== 200) return res.status(404).json({ error: 'Not found' });
      const body = await new Response(r.stream).text();
      res.setHeader('Content-Type', 'application/json');
      return res.status(200).send(body);
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const code = String(b.code || '');
      if (!validCode(code)) return res.status(400).json({ error: 'Invalid barcode' });
      const text = String(b.text || '').trim().slice(0, 5000);
      if (text.length < 5) return res.status(400).json({ error: 'Ingredients text is too short' });
      const name = String(b.name || '').trim().slice(0, 120);
      let thumb = String(b.thumb || '');
      if (thumb.length > 200000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(thumb)) thumb = '';
      const rec = { code, text, name, thumb, t: Date.now() };
      await put(path(code), JSON.stringify(rec), {
        access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json'
      });
      return res.status(200).json({ ok: true, t: rec.t });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Storage error' });
  }
}
