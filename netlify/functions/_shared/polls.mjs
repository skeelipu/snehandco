// Single source of truth for every poll and survey the site accepts.
// Client pages send only ids; anything not listed here is rejected.
export const MIN_VISIBLE = 20; // results stay hidden until a poll has this many votes

export const POLLS = {
  'home-interest':    { multi: true,  options: ['everyday', 'little', 'rewear'] },
  'little-age':       { multi: false, options: ['newborn-2', '2-6', '7-12', '12plus'] },
  'rewear-use':       { multi: false, options: ['definitely', 'maybe', 'no'] },
  'rewear-matters':   { multi: false, options: ['credit', 'doorstep', 'quality', 'reuse'] },
  'everyday-study-a': { multi: false, options: ['yes', 'no', 'missing'] },
  'everyday-study-b': { multi: false, options: ['yes', 'no', 'missing'] },
  'everyday-priority':{ multi: true,  options: ['fit', 'fabric', 'care', 'colours', 'price'] },
  'journal-start':    { multi: false, options: ['little', 'everyday', 'both'] },
  'journal-matters':  { multi: false, options: ['care', 'softness', 'fit'] },
  'journal-palette':  { multi: false, options: ['earth', 'pastel', 'prints'] },
  'journal-test':     { multi: false, options: ['yes', 'maybe'] },
};

export const SURVEYS = {
  little: {
    single: {
      age: ['newborn-2', '2-6', '7-12', '12plus'],
      price: ['u499', '500-799', '800-1199', '1200-1799', '1800plus'],
      frequency: ['2-3-months', '6-months', 'yearly'],
    },
    multi: {
      categories: ['essentials', 'playwear', 'dresses-coords', 'occasion'],
      fabrics: ['cotton', 'muslin', 'knits', 'banana-cotton'],
    },
    text: ['frustration'],
  },
  everyday: {
    single: {
      silhouette: ['shirt', 'dress'],
      price: ['u999', '1000-1799', '1800-2799', '2800-3999', '4000plus'],
    },
    multi: {},
    text: ['frustration'],
  },
};
