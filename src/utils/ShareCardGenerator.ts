/**
 * ShareCardGenerator.ts
 * Composites a branded 1200x675 cyber-dark PNG share card on an offscreen <canvas>
 * featuring the live 3D workbench snapshot, project title, star rating badge,
 * circuit stats, and a 4-line syntax-tinted C++ code preview.
 */

export interface ShareCardOptions {
  snapshotDataUrl: string;
  projectTitle: string;
  isCompleted: boolean;
  stars?: number;
  partsCount: number;
  wiresCount: number;
  code: string;
  highlightMetric?: string;
}

const CARD_W = 1200;
const CARD_H = 675;

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

interface Token {
  text: string;
  color: string;
}

const KEYWORDS = new Set([
  'void', 'int', 'float', 'double', 'bool', 'char', 'byte', 'long', 'unsigned',
  'const', 'if', 'else', 'for', 'while', 'return', 'true', 'false',
  'HIGH', 'LOW', 'OUTPUT', 'INPUT', 'INPUT_PULLUP',
]);

const BUILTINS = new Set([
  'setup', 'loop', 'pinMode', 'digitalWrite', 'digitalRead',
  'analogWrite', 'analogRead', 'delay', 'delayMicroseconds',
  'millis', 'tone', 'noTone', 'Serial', 'begin', 'println', 'print',
  'Servo', 'attach', 'write', 'pulseIn',
]);

function tokenizeCppLine(line: string): Token[] {
  const trimmed = line.trimEnd();
  if (!trimmed) return [{ text: ' ', color: '#e2e8f0' }];

  const commentIdx = trimmed.indexOf('//');
  const codePart = commentIdx >= 0 ? trimmed.slice(0, commentIdx) : trimmed;
  const commentPart = commentIdx >= 0 ? trimmed.slice(commentIdx) : '';

  const tokens: Token[] = [];
  if (codePart.trimStart().startsWith('#')) {
    tokens.push({ text: codePart, color: '#c084fc' });
  } else {
    const regex = /("[^"]*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|[^\sA-Za-z0-9_"]+|\s+)/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(codePart)) !== null) {
      const word = match[0];
      if (word.startsWith('"')) {
        tokens.push({ text: word, color: '#34d399' });
      } else if (/^\d/.test(word)) {
        tokens.push({ text: word, color: '#fbbf24' });
      } else if (KEYWORDS.has(word)) {
        tokens.push({ text: word, color: '#38bdf8' });
      } else if (BUILTINS.has(word)) {
        tokens.push({ text: word, color: '#fde047' });
      } else if (/^[A-Za-z_]/.test(word)) {
        tokens.push({ text: word, color: '#e2e8f0' });
      } else {
        tokens.push({ text: word, color: '#94a3b8' });
      }
    }
  }

  if (commentPart) {
    tokens.push({ text: commentPart, color: '#64748b' });
  }
  return tokens;
}

function getPreviewLines(code: string): string[] {
  const allLines = code.split(/\r?\n/);
  const nonEmpty = allLines.filter((l) => l.trim().length > 0);
  const setupIdx = nonEmpty.findIndex((l) => l.includes('void setup') || l.includes('void loop'));
  const start = setupIdx >= 0 && nonEmpty.length - setupIdx >= 4 ? setupIdx : 0;
  const slice = nonEmpty.slice(start, start + 4);
  while (slice.length < 4) slice.push('');
  return slice;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

export async function generateShareCardPng(options: ShareCardOptions): Promise<string> {
  const {
    snapshotDataUrl,
    projectTitle,
    isCompleted,
    stars = 3,
    partsCount,
    wiresCount,
    code,
    highlightMetric,
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for share card.');
  }

  // 1. Cyber-Dark Background + Ambient Glows
  const bgGrad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bgGrad.addColorStop(0, '#020617');
  bgGrad.addColorStop(0.5, '#0b1224');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const cyanGlow = ctx.createRadialGradient(220, 90, 20, 220, 90, 520);
  cyanGlow.addColorStop(0, 'rgba(6, 182, 212, 0.16)');
  cyanGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const tealGlow = ctx.createRadialGradient(1040, 580, 20, 1040, 580, 480);
  tealGlow.addColorStop(0, 'rgba(20, 184, 166, 0.14)');
  tealGlow.addColorStop(1, 'rgba(20, 184, 166, 0)');
  ctx.fillStyle = tealGlow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle tech grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= CARD_W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CARD_H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= CARD_H; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(CARD_W, gy);
    ctx.stroke();
  }

  // 2. Header: Logo Badge + Project Title + Star Rating Badge
  const padX = 40;
  const headerY = 24;

  // Logo icon box
  const logoGrad = ctx.createLinearGradient(padX, headerY, padX + 44, headerY + 44);
  logoGrad.addColorStop(0, '#06b6d4');
  logoGrad.addColorStop(1, '#14b8a6');
  roundRectPath(ctx, padX, headerY, 44, 44, 12);
  ctx.fillStyle = logoGrad;
  ctx.fill();

  // Stylized CPU/chip glyph inside logo box
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, padX + 12, headerY + 12, 20, 20, 4);
  ctx.stroke();
  ctx.fillStyle = '#020617';
  ctx.fillRect(padX + 18, headerY + 18, 8, 8);

  // Brand title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('ArduinoLab', padX + 56, headerY + 2);

  ctx.fillStyle = '#22d3ee';
  const brandW = ctx.measureText('ArduinoLab ').width;
  ctx.fillText('3D', padX + 56 + brandW, headerY + 2);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.fillText('3D ROBOTICS WORKBENCH', padX + 56, headerY + 28);

  // Divider dot + Project Title
  const titleX = padX + 278;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(titleX - 18, headerY + 6);
  ctx.lineTo(titleX - 18, headerY + 38);
  ctx.stroke();

  const starBadgeW = isCompleted ? 210 : 148;
  const maxTitleW = CARD_W - padX - starBadgeW - titleX - 20;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, projectTitle, maxTitleW), titleX, headerY + 22);

  // Right Star Rating / Status Badge
  const badgeX = CARD_W - padX - starBadgeW;
  const badgeY = headerY + 4;
  const badgeH = 36;
  roundRectPath(ctx, badgeX, badgeY, starBadgeW, badgeH, 18);
  if (isCompleted) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const starCount = Math.max(1, Math.min(3, stars));
    for (let s = 0; s < 3; s++) {
      drawStar(
        ctx,
        badgeX + 24 + s * 22,
        badgeY + badgeH / 2,
        8,
        3.6,
        s < starCount ? '#fbbf24' : 'rgba(148, 163, 184, 0.35)'
      );
    }
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('MASTERED', badgeX + 92, badgeY + badgeH / 2 + 0.5);
  } else {
    ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(badgeX + 20, badgeY + badgeH / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#a5f3fc';
    ctx.font = '700 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('3D BUILD', badgeX + 34, badgeY + badgeH / 2 + 0.5);
  }

  // 3. Main 3D Workbench Screenshot Frame with Glowing Cyan Border
  const frameX = padX;
  const frameY = 86;
  const frameW = CARD_W - padX * 2;
  const frameH = 422;
  const frameR = 18;

  ctx.save();
  roundRectPath(ctx, frameX, frameY, frameW, frameH, frameR);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.clip();

  if (snapshotDataUrl) {
    try {
      const img = await loadImage(snapshotDataUrl);
      const scale = Math.max(frameW / img.width, frameH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = frameX + (frameW - drawW) / 2;
      const drawY = frameY + (frameH - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    } catch {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(frameX, frameY, frameW, frameH);
    }
  }

  // Subtle bottom vignette inside 3D frame for depth
  const vignette = ctx.createLinearGradient(0, frameY + frameH - 70, 0, frameY + frameH);
  vignette.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vignette.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(frameX, frameY + frameH - 70, frameW, 70);

  // Optional highlight metric pill (e.g. "194 ms · PRO REFLEX")
  if (highlightMetric) {
    ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const metricText = highlightMetric.trim().toUpperCase();
    const tw = ctx.measureText(metricText).width;
    const pillW = Math.min(frameW - 48, tw + 46);
    const pillH = 44;
    const pillX = frameX + 24;
    const pillY = frameY + frameH - pillH - 20;

    roundRectPath(ctx, pillX, pillY, pillW, pillH, 22);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(pillX + 20, pillY + pillH / 2, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ecfdf5';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateText(ctx, metricText, pillW - 44), pillX + 34, pillY + pillH / 2 + 0.5);
  }
  ctx.restore();

  // Glowing cyan border around 3D viewport
  ctx.save();
  roundRectPath(ctx, frameX, frameY, frameW, frameH, frameR);
  ctx.shadowColor = 'rgba(6, 182, 212, 0.6)';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // 4. Footer Stats Strip + 4-Line Syntax-Tinted Code Preview
  const footerY = 526;
  const footerH = 124;

  // Left: 3 Stat Cards
  const stats = [
    { label: 'PARTS', value: String(partsCount), accent: '#22d3ee' },
    { label: 'WIRES', value: String(wiresCount), accent: '#34d399' },
    { label: 'LINES C++', value: String(code.split(/\r?\n/).length), accent: '#f59e0b' },
  ];

  const statW = 136;
  const statGap = 14;
  const statH = 92;

  stats.forEach((st, idx) => {
    const sx = padX + idx * (statW + statGap);
    const sy = footerY;

    roundRectPath(ctx, sx, sy, statW, statH, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Accent top bar
    roundRectPath(ctx, sx + 16, sy + 10, 32, 3.5, 2);
    ctx.fillStyle = st.accent;
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 30px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(st.value, sx + 16, sy + 24);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText(st.label, sx + 16, sy + 64);
  });

  // Tagline under stat cards
  ctx.fillStyle = '#64748b';
  ctx.font = '600 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Interactive 3D Circuit & C++ Simulator • Built with ArduinoLab 3D', padX, footerY + 104);

  // Right: 4-Line Syntax-Tinted Code Preview Box
  const codeBoxX = padX + stats.length * (statW + statGap) + 12;
  const codeBoxW = CARD_W - padX - codeBoxX;
  const codeBoxY = footerY;
  const codeBoxH = footerH;

  roundRectPath(ctx, codeBoxX, codeBoxY, codeBoxW, codeBoxH, 14);
  ctx.fillStyle = 'rgba(9, 13, 26, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Mini code header bar
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(codeBoxX + 16, codeBoxY + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(codeBoxX + 28, codeBoxY + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(codeBoxX + 40, codeBoxY + 14, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText('sketch.ino', codeBoxX + 54, codeBoxY + 14);

  // Render 4 syntax-tinted lines
  const previewLines = getPreviewLines(code);
  ctx.font = '500 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textBaseline = 'top';

  const codeStartX = codeBoxX + 16;
  const codeMaxX = codeBoxX + codeBoxW - 16;

  previewLines.forEach((line, i) => {
    const ly = codeBoxY + 30 + i * 22;
    ctx.fillStyle = '#475569';
    ctx.fillText(`${i + 1}`, codeStartX, ly);

    let cursorX = codeStartX + 22;
    const tokens = tokenizeCppLine(line);
    for (const tok of tokens) {
      if (cursorX >= codeMaxX) break;
      const w = ctx.measureText(tok.text).width;
      ctx.fillStyle = tok.color;
      if (cursorX + w > codeMaxX) {
        const clipped = truncateText(ctx, tok.text, codeMaxX - cursorX);
        ctx.fillText(clipped, cursorX, ly);
        break;
      }
      ctx.fillText(tok.text, cursorX, ly);
      cursorX += w;
    }
  });

  return canvas.toDataURL('image/png');
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}
