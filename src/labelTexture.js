import * as THREE from 'three';
import { BRAND } from './flavors.js';

const W = 2048;
const H = 1024;

/** Ждём шрифты, иначе canvas нарисует текст системным шрифтом. */
async function waitFonts() {
  if (!document.fonts) return;
  const load = Promise.all([
    document.fonts.load('900 170px "Unbounded Variable"', 'VOLNA'),
    document.fonts.load('700 60px "Unbounded Variable"', 'LIME ЛАЙМ'),
    document.fonts.load('600 28px "Inter Variable"', 'ГАЗ Abc'),
    document.fonts.load('500 24px "Inter Variable"', 'Состав'),
  ]);
  const timeout = new Promise((r) => setTimeout(r, 3000));
  await Promise.race([load, timeout]).catch(() => {});
}

export async function makeLabelTextures(flavors, renderer) {
  await waitFonts();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  return flavors.map((f) => {
    const tex = new THREE.CanvasTexture(drawLabel(f));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  });
}

/**
 * Этикетка оборачивает цилиндр целиком: x=0 и x=W — задняя сторона (шов),
 * x=W/2 — лицевая сторона, смотрящая в камеру.
 */
function drawLabel(f) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // фон: вертикальный градиент цвета вкуса
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, f.canDark);
  g.addColorStop(0.3, f.can);
  g.addColorStop(0.7, f.can);
  g.addColorStop(1, f.canDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // блёстки
  let seed = f.id.length * 97;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.fillStyle = f.accent;
  for (let i = 0; i < 160; i++) {
    ctx.globalAlpha = 0.08 + rnd() * 0.2;
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H * 0.55, 2 + rnd() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // волны: период кратен ширине, чтобы шов был бесшовным
  const wave = (x, k) =>
    Math.sin((x / W) * Math.PI * 2 * 3 + k * 0.7) * 34 +
    Math.sin((x / W) * Math.PI * 2 * 7 + k) * 8;

  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * 0.7 + wave(x, 0));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = hexA(f.accent, 0.22);
  ctx.fill();

  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = H * 0.66 + k * 30 + wave(x, k);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = hexA(f.accent, 0.9 - k * 0.16);
    ctx.lineWidth = 9 - k * 1.3;
    ctx.stroke();
  }

  // верхняя бегущая строка по всему кругу
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 28px "Inter Variable", sans-serif';
  ctx.textBaseline = 'middle';
  const strip = 'ГАЗИРОВАННЫЙ НАПИТОК  •  БЕЗ ДОБАВЛЕННОГО САХАРА  •  ';
  spaced(ctx, strip.repeat(3), 0, 70, 4);

  // ЛИЦЕВАЯ СТОРОНА
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 128px "Unbounded Variable", sans-serif';
  ctx.fillText(BRAND.name, cx, H * 0.4);
  ctx.shadowBlur = 0;

  ctx.fillStyle = f.accent;
  ctx.font = '700 44px "Unbounded Variable", sans-serif';
  ctx.fillText(f.label, cx, H * 0.54);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 30px "Inter Variable", sans-serif';
  ctx.fillText('330 МЛ', cx, H * 0.93);

  // ЗАДНЯЯ СТОРОНА (вокруг шва рисуем дважды: у x=0 и x=W)
  for (const bx of [0, W]) drawBack(ctx, f, bx);

  // штрихкод сбоку
  drawBarcode(ctx, W * 0.8, H * 0.26, rnd);

  return c;
}

function drawBack(ctx, f, cx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '700 40px "Unbounded Variable", sans-serif';
  ctx.fillText(f.name.toUpperCase(), cx, H * 0.24);
  ctx.font = '500 24px "Inter Variable", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const lines = [
    'Состав: вода артезианская, сок прямого',
    'отжима 12%, диоксид углерода, экстракты',
    'трав, стевия. Пищевая ценность на 100 мл:',
    `белки 0 г, жиры 0 г, углеводы 2,2 г, ${Math.round(f.kcal / 3.3)} ккал.`,
    'Хранить при температуре от +2 до +25 °C.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, cx, H * 0.33 + i * 36));
}

function drawBarcode(ctx, x, y, rnd) {
  ctx.fillStyle = '#fff';
  roundRect(ctx, x - 10, y - 10, 200, 150, 10);
  ctx.fill();
  ctx.fillStyle = '#111';
  let px = x;
  while (px < x + 180) {
    const w = 2 + Math.floor(rnd() * 5);
    ctx.fillRect(px, y, w, 100);
    px += w + 2 + Math.floor(rnd() * 4);
  }
  ctx.font = '500 18px "Inter Variable", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('4 600000 000000', x, y + 124);
}

function spaced(ctx, text, x, y, spacing) {
  ctx.textAlign = 'left';
  for (const ch of text) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + spacing;
    if (x > W) break;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
