// Ключевые кадры полёта банки. Каждый кадр привязан к секции:
//   scrollY = верх секции + at * высота секции + vh * высота окна
// Через все кадры проходит одна плавная кривая (кубический сплайн Эрмита): банка не тормозит
// на каждом кадре, а пролетает их без рывков. Мягкое замедление при остановке скролла — в main.js.
// cut: true — «невидимый прыжок»: банка мгновенно переносится в этот кадр (оба кадра за краем экрана).

const TAU = Math.PI * 2;
const P = (x, y, z, rx, ry, rz, s) => ({ x, y, z, rx, ry, rz, s });

export const KEYFRAMES = [
  // 1. Hero: банка по центру перед огромным словом VOLNA
  { section: '#hero', vh: 0, pose: P(0, -0.15, 0, 0.12, -0.35, -0.14, 1) },
  // уходит вверх с вращением
  { section: '#hero', vh: 0.6, pose: P(0.6, 6.5, -1, 0.5, 1.6, 0.6, 0.85) },
  // 2. О бренде: невидимый прыжок за правый край — и прилёт справа
  { section: '#about', vh: -0.32, cut: true, pose: P(9.5, -1.4, 0, -0.2, -3.6, -0.5, 1) },
  { section: '#about', vh: 0, pose: P(2.9, -0.1, 0, 0.05, -0.4, 0.16, 1.05) },
  { section: '#about', vh: 0.6, pose: P(2.6, 0.25, 0.5, -0.05, -0.1, 0.1, 1.05) },
  // 3. Вкусы: каждый вкус — полный оборот (смена этикетки на половине оборота)
  { section: '#flavors', vh: 0, pose: P(2.1, 0, 1, 0, 0, -0.08, 1.1) },
  { section: '#flavors', vh: 0.5, pose: P(2.1, 0.55, 1, 0.12, TAU * 0.5, 0.25, 1.0) },
  { section: '#flavors', vh: 1, pose: P(2.1, 0, 1, 0, TAU, -0.08, 1.1) },
  { section: '#flavors', vh: 1.5, pose: P(2.1, 0.55, 1, 0.12, TAU * 1.5, 0.25, 1.0) },
  { section: '#flavors', vh: 2, pose: P(2.1, 0, 1, 0, TAU * 2, -0.08, 1.1) },
  { section: '#flavors', vh: 3, pose: P(2.1, 0, 1, 0, TAU * 2 + 0.3, -0.04, 1.1) },
  // 4. Состав: банка слева и ближе к камере — крупный план капель
  { section: '#ingredients', vh: 0, pose: P(-2.4, -0.3, 2.2, 0.35, TAU * 2 + 0.7, 0.4, 1.05) },
  { section: '#ingredients', vh: 0.6, pose: P(-2.3, 0, 2.4, 0.2, TAU * 2 + 1.3, 0.3, 1.05) },
  // 5. Отзывы: маленькая, далеко в фоне
  { section: '#reviews', vh: 0, pose: P(4, 1.9, -5, 0.2, TAU * 2 + 3, -0.3, 0.8) },
  { section: '#reviews', vh: 0.6, pose: P(3.4, 1.5, -5, 0.1, TAU * 2 + 3.8, -0.2, 0.8) },
  // 6. Купить: в центре, наклон к зрителю, видно крышку
  { section: '#buy', vh: 0, pose: P(0, -0.25, 0.6, 0.38, TAU * 3, 0, 1.0) },
];

export const KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'];

export function createScrollTimeline(keyframes = KEYFRAMES) {
  const frames = keyframes.map((k) => ({ ...k, y: 0 }));

  function refresh() {
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    let prev = -Infinity;
    frames.forEach((f) => {
      const el = document.querySelector(f.section);
      const top = el.getBoundingClientRect().top + window.scrollY;
      let y = top + (f.at || 0) * el.offsetHeight + (f.vh || 0) * vh;
      y = Math.min(Math.max(y, 0), max);
      if (y <= prev) y = prev + 1; // кадры строго по возрастанию
      f.y = y;
      prev = y;
    });

    // касательные сплайна: наклон по соседним кадрам; ноль на краях и у прыжков
    frames.forEach((f, i) => {
      f.m = {};
      const a = frames[i - 1];
      const b = frames[i + 1];
      const flat = !a || !b || f.cut || b.cut;
      for (const k of KEYS) f.m[k] = flat ? 0 : (b.pose[k] - a.pose[k]) / (b.y - a.y);
    });
  }

  /** Сколько «прыжков» уже позади: если число изменилось, сглаживание надо сбросить. */
  function cutIndex(scroll) {
    let n = 0;
    for (const f of frames) if (f.cut && scroll >= f.y) n++;
    return n;
  }

  /** Поза банки для данной прокрутки (+ адаптация под ширину экрана). */
  function poseAt(scroll, out = {}) {
    let i = 0;
    while (i < frames.length - 1 && scroll >= frames[i + 1].y) i++;
    const a = frames[i];
    const b = frames[Math.min(i + 1, frames.length - 1)];
    if (a === b || b.cut) {
      for (const k of KEYS) out[k] = a.pose[k];
    } else {
      const h = b.y - a.y;
      const t = Math.min(Math.max((scroll - a.y) / h, 0), 1);
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      for (const k of KEYS)
        out[k] = h00 * a.pose[k] + h10 * h * a.m[k] + h01 * b.pose[k] + h11 * h * b.m[k];
    }

    // адаптив: на узких экранах держим банку ближе к центру и мельче
    const aspect = window.innerWidth / window.innerHeight;
    if (aspect < 1) {
      out.x *= 0.28;
      out.y = out.y * 0.8 + 0.9;
      out.s *= 0.62;
    } else if (aspect < 1.6) {
      out.x *= Math.max(0.65, aspect / 1.6);
      out.s *= 0.9;
    }
    return out;
  }

  return { refresh, poseAt, cutIndex, frames };
}
