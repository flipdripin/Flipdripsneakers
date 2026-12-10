// Men's size charts per brand, keyed by UK size (the size we stock by).
// Each row: [UK, US, EU, foot length in cm]. Brands convert differently,
// so a UK 8 Nike is not the same EU size as a UK 8 Adidas.
const rows = (list) => Object.fromEntries(list.map(([uk, us, eu, cm]) => [uk, { UK: uk, US: us, EU: eu, cm }]))

const NIKE = rows([
  [6, 7, '40', 25], [6.5, 7.5, '40.5', 25.5], [7, 8, '41', 26], [7.5, 8.5, '42', 26.5],
  [8, 9, '42.5', 27], [8.5, 9.5, '43', 27.5], [9, 10, '44', 28], [9.5, 10.5, '44.5', 28.5],
  [10, 11, '45', 29], [10.5, 11.5, '45.5', 29.5], [11, 12, '46', 30], [12, 13, '47.5', 31],
])

export const SIZE_CHARTS = {
  Nike: { chart: NIKE, note: 'Most Nike pairs run true to size. Dunks and Air Force 1s run slightly big: half a size down works for many.' },
  Jordan: { chart: NIKE, note: 'Jordan follows the Nike chart. AJ1s run true to size; AJ4s feel snug, so go half a size up if you have wide feet.' },
  Adidas: {
    chart: rows([
      [6, 6.5, '39⅓', 24.6], [6.5, 7, '40', 25], [7, 7.5, '40⅔', 25.5], [7.5, 8, '41⅓', 25.9],
      [8, 8.5, '42', 26.3], [8.5, 9, '42⅔', 26.7], [9, 9.5, '43⅓', 27.1], [9.5, 10, '44', 27.6],
      [10, 10.5, '44⅔', 28], [10.5, 11, '45⅓', 28.4], [11, 11.5, '46', 28.8], [12, 12.5, '47⅓', 29.7],
    ]),
    note: 'Adidas uses thirds in EU sizes. Sambas and Gazelles run slightly big; Yeezy 350s run small: go half a size up.',
  },
  'New Balance': {
    chart: rows([
      [6, 6.5, '39.5', 24.5], [6.5, 7, '40', 25], [7, 7.5, '40.5', 25.5], [7.5, 8, '41.5', 26],
      [8, 8.5, '42', 26.5], [8.5, 9, '42.5', 27], [9, 9.5, '43', 27.5], [9.5, 10, '44', 28],
      [10, 10.5, '44.5', 28.5], [10.5, 11, '45', 29], [11, 11.5, '45.5', 29.5], [12, 12.5, '47', 30.5],
    ]),
    note: 'New Balance UK sizes are half a size below US. The 550 runs big (half a size down); 9060 and 2002R are true to size.',
  },
  Puma: {
    chart: rows([
      [6, 7, '39', 25], [6.5, 7.5, '40', 25.5], [7, 8, '40.5', 26], [7.5, 8.5, '41', 26.5],
      [8, 9, '42', 27], [8.5, 9.5, '42.5', 27.5], [9, 10, '43', 28], [9.5, 10.5, '44', 28.5],
      [10, 11, '44.5', 29], [10.5, 11.5, '45', 29.5], [11, 12, '46', 30], [12, 13, '47', 31],
    ]),
    note: 'Puma runs true to size. The Suede has a roomy toe box, so narrow feet can go half a size down.',
  },
  Vans: {
    chart: rows([
      [6, 7, '39', 25], [6.5, 7.5, '40', 25.5], [7, 8, '40.5', 26], [7.5, 8.5, '41', 26.5],
      [8, 9, '42', 27], [8.5, 9.5, '42.5', 27.5], [9, 10, '43', 28], [9.5, 10.5, '44', 28.5],
      [10, 11, '44.5', 29], [10.5, 11.5, '45', 29.5], [11, 12, '46', 30], [12, 13, '47', 31],
    ]),
    note: 'Vans run slightly big. If you are between sizes, take the smaller one.',
  },
}
export const CHART_BRANDS = Object.keys(SIZE_CHARTS)

export const sizeFor = (uk, system, brand = 'Nike') => {
  const row = (SIZE_CHARTS[brand] || SIZE_CHARTS.Nike).chart[uk]
  return row ? row[system] : uk
}
