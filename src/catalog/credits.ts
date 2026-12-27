/** Origem e licença dos sons. O aplicativo mostra isto em Mais → Sobre os sons; a CC BY exige. */
export const CREDITS = {
  brid: {
    name: 'Brazilian Rhythmic Instruments Dataset (BRID)',
    authors: 'Lucas S. Maia, Pedro D. de Tomaz Júnior, Magdalena Fuentes, Martín Rocamora, Luiz W. P. Biscainho, Maurício V. M. da Costa e Sara Cohen',
    players: 'Percussão: Ticva, Kayro e Batata',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br',
    url: 'https://zenodo.org/records/14051323',
    changes: 'Batidas individuais recortadas dos solos, filtradas e niveladas. O surdo recebeu reforço de harmônicos.',
  },
  vcsl: {
    name: 'Versilian Community Sample Library (VCSL)',
    authors: 'Versilian Studios',
    players: '',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br',
    url: 'https://github.com/sgossner/VCSL',
    changes: 'Palmas e madeira, recortadas, filtradas e niveladas.',
  },
} as const;
