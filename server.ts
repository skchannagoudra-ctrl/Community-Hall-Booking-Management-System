import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

app.get('/api/health', (_req: Request, res: Response) => {
  const hasFirebaseConfig = fs.existsSync(
    path.resolve(__dirname, 'firebase-applet-config.json')
  );
  res.json({
    ok: true,
    firebaseConfigured: hasFirebaseConfig,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/reports/csv', (req: Request, res: Response) => {
  const { rows } = req.body as {
    rows?: Array<Record<string, string | number>>;
  };
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Report rows array is required.' });
    return;
  }
  if (rows.length > 500) {
    res.status(400).json({ error: 'Report row limit exceeded (max 500).' });
    return;
  }

  const headers = [
    'Booking Reference',
    'Hall Name',
    'Event Title',
    'Event Type',
    'Customer Name',
    'Event Date',
    'Time Slot',
    'Guests',
    'Total Charge (USD)',
    'Status',
  ];

  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) =>
      [
        row.referenceCode,
        row.hallName,
        row.eventTitle,
        row.eventType,
        row.customerName,
        row.eventDate,
        row.timeSlot,
        row.guestCount,
        row.totalAmount,
        row.status,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="community-hall-bookings-report.csv"'
  );
  res.send(csvLines.join('\n'));
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
