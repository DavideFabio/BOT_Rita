import express from 'express';
import bodyParser from 'body-parser';
import fetch from 'node-fetch';
import crypto from 'crypto';

const app = express();
app.use(bodyParser.json({ verify: (req, res, buf) => { req.rawBody = buf } }));

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'rita123';
const PAGE_TOKEN = process.env.PAGE_TOKEN;
const APP_SECRET = process.env.APP_SECRET;
const PORT = process.env.PORT || 3000;

// 1. verifica webhook (Meta fa GET)
app.get('/webhook', (req, res) => {
  if (req.query['hub.verify_token'] === VERIFY_TOKEN) {
    return res.send(req.query['hub.challenge']);
  }
  res.sendStatus(403);
});

// 2. ricevi eventi
app.post('/webhook', async (req, res) => {
  // verifica firma (consigliato da Meta)
  if (APP_SECRET) {
    const sig = req.headers['x-hub-signature-256'];
    const expected = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(req.rawBody).digest('hex');
    if (sig!== expected) return res.sendStatus(401);
  }
  res.sendStatus(200);

  const change = req.body.entry?.[0]?.changes?.[0];
  if (change?.field!== 'comments') return;

  const { id: commentId, text = '', media } = change.value;
  if (!text.toLowerCase().includes('gonfiore')) return;

  try {
    // risposta pubblica
    await fetch(`https://graph.instagram.com/v19.0/${commentId}/replies`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ message: 'ciao! ti ho scritto in privato', access_token: PAGE_TOKEN })
    });
    // DM privato
    await fetch(`https://graph.instagram.com/v19.0/${commentId}/private_replies`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ message: 'Ciao, piacere Rita!', access_token: PAGE_TOKEN })
    });
    console.log('fatto per', commentId);
  } catch(e){ console.error(e) }
});

// 3. endpoint per tenere sveglio Render
app.get('/health', (req,res)=> res.send('ok'));

app.listen(PORT, ()=> console.log('live su', PORT));