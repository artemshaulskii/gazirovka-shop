// Единый конфиг бренда и вкусов. Поменяй здесь — изменится и сайт, и этикетки на банке.

export const BRAND = {
  name: 'VOLNA',
  tagline: 'Газировка, которая звучит',
};

export const FLAVORS = [
  {
    id: 'lime-mint',
    name: 'Лайм — мята',
    label: 'LIME · MINT',
    tagline: 'Холодный щелчок свежести',
    desc:
      'Сок спелого лайма и листья перечной мяты. Кисло, ярко, с ледяным послевкусием — как первый глоток после жаркого дня.',
    notes: ['Лайм', 'Перечная мята', 'Цедра'],
    kcal: 28,
    can: '#1f9d55',
    canDark: '#0b4426',
    accent: '#d9ff6b',
    bg: ['#1d7a4e', '#04140d'],
    rim: '#9dff6b',
    ingredient: 'lime',
  },
  {
    id: 'passion-mango',
    name: 'Маракуйя — манго',
    label: 'PASSION · MANGO',
    tagline: 'Тропики в каждом пузырьке',
    desc:
      'Мякоть маракуйи с семечками и сочное манго. Сладость с кислинкой, густой аромат и долгое фруктовое послевкусие.',
    notes: ['Маракуйя', 'Манго', 'Капля лайма'],
    kcal: 34,
    can: '#f0861a',
    canDark: '#6e2c03',
    accent: '#ffe066',
    bg: ['#c55a10', '#250c02'],
    rim: '#ffc04d',
    ingredient: 'passion',
  },
  {
    id: 'cherry-cola',
    name: 'Вишня — кола',
    label: 'CHERRY · COLA',
    tagline: 'Классика с тёмной ягодой',
    desc:
      'Пряная кола на орехе колы и ванили плюс тёмная вишня. Глубокий бархатный вкус без добавленного сахара.',
    notes: ['Тёмная вишня', 'Орех колы', 'Ваниль'],
    kcal: 30,
    can: '#a3142f',
    canDark: '#3a0410',
    accent: '#ff8aa0',
    bg: ['#86102c', '#170206'],
    rim: '#ff5c7a',
    ingredient: 'cherry',
  },
];

export const PACKS = [
  { count: 6, price: 690 },
  { count: 12, price: 1290, badge: 'Хит' },
  { count: 24, price: 2390, badge: '−15%' },
];
