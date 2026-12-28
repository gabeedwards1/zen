// What every item is made of, physically. Origin is the middle of the item's height.
// h = full height when standing, r = widest horizontal reach (used for spacing).
// shapes: box [hx,hy,hz], cyl [r,halfHeight], ball [r], cone [r,halfHeight], cap [r,halfLen]
// each shape may carry p: [x,y,z] and ax: 'x' | 'z' to lay it along an axis.
const box = (hx, hy, hz, p, o = {}) => ({ k: 'box', a: [hx, hy, hz], p, ...o });
const cyl = (r, hh, p, o = {}) => ({ k: 'cyl', a: [r, hh], p, ...o });
const ball = (r, p) => ({ k: 'ball', a: [r], p });
const cap = (r, hl, p, o = {}) => ({ k: 'cap', a: [r, hl], p, ...o });
const cone = (r, hh, p, o = {}) => ({ k: 'cone', a: [r, hh], p, ...o });

export const ITEMS = {
  // small
  maki:       { name: 'Maki roll',     h: .56, r: .44, shapes: [cyl(.44, .28)], stack: 1 },
  salmon:     { name: 'Salmon nigiri', h: .56, r: .55, shapes: [box(.5, .28, .27)], stack: 1 },
  tuna:       { name: 'Tuna nigiri',   h: .56, r: .55, shapes: [box(.5, .28, .27)], stack: 1 },
  tamago:     { name: 'Tamago nigiri', h: .56, r: .55, shapes: [box(.5, .28, .27)], stack: 1 },
  strawberry: { name: 'Strawberry',    h: .8,  r: .4,  shapes: [ball(.36, [0, -.02, 0]), cone(.2, .2, [0, .18, 0]), cyl(.2, .4)] },
  tomato:     { name: 'Cherry tomato', h: .7,  r: .36, shapes: [ball(.35)] },
  macaron:    { name: 'Macaron',       h: .42, r: .42, shapes: [cyl(.42, .21)], stack: 1 },
  cookie:     { name: 'Cookie',        h: .2,  r: .45, shapes: [cyl(.45, .1)], stack: 1 },
  cheese:     { name: 'Cheese cube',   h: .62, r: .44, shapes: [box(.31, .31, .31)], stack: 1 },
  block:      { name: 'Toy block',     h: .7,  r: .5,  shapes: [box(.35, .35, .35)], stack: 1 },
  marble:     { name: 'Marble',        h: .6,  r: .3,  shapes: [ball(.3)] },
  // medium
  egg:        { name: 'Egg',           h: .84, r: .54, shapes: [ball(.42, [-.06, 0, 0]), ball(.34, [.2, 0, 0])] },
  dango:      { name: 'Dango',         h: .5,  r: 1.05, shapes: [cap(.25, .52, [-.2, 0, 0], { ax: 'x' }), box(.68, .25, .15, [-.2, 0, 0]), box(.45, .04, .04, [.6, 0, 0], { l: 1 })] },
  lemon:      { name: 'Lemon',         h: .9,  r: .66, shapes: [ball(.45), cap(.2, .42, [0, 0, 0], { ax: 'x' })] },
  apple:      { name: 'Apple',         h: 1.2, r: .68, shapes: [ball(.64, [0, .04, 0]), cyl(.34, .55, [0, -.05, 0])] },
  orange:     { name: 'Orange',        h: 1.28, r: .64, shapes: [ball(.64)] },
  tennis:     { name: 'Tennis ball',   h: 1.2, r: .6,  shapes: [ball(.6)] },
  donut:      { name: 'Donut',         h: .5,  r: .78, shapes: [cyl(.78, .25)], stack: 1 },
  toast:      { name: 'Toast',         h: .26, r: .86, shapes: [box(.64, .13, .6)], stack: 1 },
  can:        { name: 'Soda can',      h: 1.4, r: .47, shapes: [cyl(.47, .7)], stack: 1 },
  mug:        { name: 'Mug',           h: 1.1, r: .8,  shapes: [cyl(.55, .55), box(.13, .3, .07, [.68, 0, 0], { l: 1 })] },
  milk:       { name: 'Milk carton',   h: 1.9, r: .68, shapes: [box(.48, .95, .48)], stack: 1 },
  cupcake:    { name: 'Cupcake',       h: 1.2, r: .66, shapes: [cyl(.46, .3, [0, -.3, 0]), cone(.66, .32, [0, .28, 0])] },
  pepper:     { name: 'Bell pepper',   h: 1.4, r: .72, shapes: [ball(.62, [0, .06, 0]), cyl(.4, .6, [0, -.1, 0])] },
  burger:     { name: 'Burger',        h: 1.1, r: .9,  shapes: [cyl(.88, .36, [0, -.19, 0]), cyl(.62, .18, [0, .37, 0])], stack: 1 },
  dice:       { name: 'Die',           h: 1.1, r: .78, shapes: [box(.55, .55, .55)], stack: 1 },
  banana:     { name: 'Banana',        h: .5,  r: 1.15, shapes: [cap(.25, .4, [0, 0, .12], { ax: 'x' }), cap(.21, .22, [-.72, 0, -.12], { ax: 'x', ry: .7 }), cap(.21, .22, [.72, 0, -.12], { ax: 'x', ry: -.7 })] },
  book:       { name: 'Book',          h: .42, r: 1.2, shapes: [box(.72, .21, .98)], stack: 1 },
  // large
  plate:      { name: 'Plate',         h: .26, r: 1.35, shapes: [cyl(1.3, .1, [0, .03, 0]), cyl(.8, .13)], stack: 1 },
  pancake:    { name: 'Pancake',       h: .32, r: 1.15, shapes: [cyl(1.15, .16)], stack: 1 },
  pin:        { name: 'Bowling pin',   h: 3.2, r: .72, shapes: [cyl(.42, .3, [0, -1.3, 0]), ball(.7, [0, -.55, 0]), cyl(.36, .6, [0, .4, 0]), ball(.38, [0, 1.2, 0])] },
  pineapple:  { name: 'Pineapple',     h: 3.2, r: .92, shapes: [cyl(.66, .95, [0, -.65, 0]), ball(.88, [0, -.6, 0]), cone(.62, .65, [0, .95, 0])] },
  cereal:     { name: 'Cereal box',    h: 2.8, r: 1.05, shapes: [box(.95, 1.4, .36)], stack: 1 },
  teapot:     { name: 'Teapot',        h: 1.9, r: 1.6, shapes: [ball(.92, [0, -.02, 0]), cyl(.6, .9, [0, -.05, 0]), box(.35, .14, .12, [1.1, .1, 0]), box(.3, .4, .1, [-1.1, .05, 0])] },
  cabbage:    { name: 'Cabbage',       h: 2.3, r: 1.25, shapes: [ball(1.15), cyl(.6, 1.1)] },
  basketball: { name: 'Basketball',    h: 2.6, r: 1.3, shapes: [ball(1.3)] },
  bowling:    { name: 'Bowling ball',  h: 2.4, r: 1.2, shapes: [ball(1.2)] },
  pizza:      { name: 'Pizza box',     h: .42, r: 1.95, shapes: [box(1.4, .21, 1.4)], stack: 1 },
  cake:       { name: 'Cake',          h: 1.7, r: 1.55, shapes: [cyl(1.5, .6, [0, -.25, 0]), cyl(.9, .2, [0, .5, 0])] },
  glove:      { name: 'Boxing glove',  h: 1.7, r: 1.6, shapes: [ball(.85, [.35, 0, 0]), cyl(.62, .5, [-.75, 0, 0], { ax: 'x' }), ball(.4, [.35, 0, .7]), box(.45, .85, .35, [.2, 0, 0])] },
  // huge
  watermelon: { name: 'Watermelon',    h: 3.2, r: 2.1, shapes: [cap(1.6, .45, [0, 0, 0], { ax: 'x' }), box(.6, 1.6, .45)] },
  teddy:      { name: 'Teddy bear',    h: 4,   r: 1.75, shapes: [ball(1.2, [0, -.8, 0]), ball(.98, [0, 1, 0]), cap(.42, .5, [.55, -1.55, .9], { ax: 'z' }), cap(.42, .5, [-.55, -1.55, .9], { ax: 'z' }), ball(.4, [1.15, -.2, .4]), ball(.4, [-1.15, -.2, .4])] },
  beachball:  { name: 'Beach ball',    h: 4,   r: 2,   shapes: [ball(2)] },
};
