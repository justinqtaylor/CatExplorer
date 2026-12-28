// Example cats, to see that every kind of coat comes out right.
export const SETS = {
  basic: [
    { name: 'Tuxedo', pattern: 'solid', coat: '#262222', dark: '#171515', light: '#3d3734', white: '#f1ece4', face: 'blaze', body: 'belly', chest: true, front: 'paws', hind: 'socks', tip: true, eyes: ['#b9b04a', '#b9b04a'], nose: '#d9958c', marks: [{ at: 'chin', side: 'left', size: 'small', color: 'coat' }], build: 'medium', head: 'medium' },
    { name: 'Calico', pattern: 'calico', coat: '#2c2624', dark: '#1d1918', light: '#8a7a6c', patch: '#cf8542', white: '#f4eee4', face: 'half', body: 'half', chest: true, front: 'whole', hind: 'socks', eyes: ['#a9a64c', '#a9a64c'], nose: '#e2a196', share: 0.5, seed: 4, ears: { left: 'patch', right: 'coat' }, build: 'medium', head: 'round' },
    { name: 'Ginger', pattern: 'classic', coat: '#d99a5c', dark: '#a85c28', light: '#efcfa6', white: '#f6efe4', face: 'muzzle', chest: true, front: 'toes', hind: 'toes', eyes: ['#c98f35', '#c98f35'], nose: '#d98d7c', contrast: 0.8, build: 'stout', head: 'round' },
    { name: 'Siamese', pattern: 'colorpoint', coat: '#dccbb2', dark: '#4a382f', light: '#efe4d2', eyes: ['#5f9fd0', '#5f9fd0'], nose: '#5b443c', contrast: 0.9, build: 'slim', head: 'narrow', ears: { size: 'large' } },
    { name: 'Bengal', pattern: 'rosettes', coat: '#c79a62', dark: '#3a271c', light: '#ead3ad', eyes: ['#8fa860', '#8fa860'], nose: '#b5604e', contrast: 0.9, build: 'slim', head: 'medium' },
    { name: 'Mackerel', pattern: 'mackerel', coat: '#94836d', dark: '#3a302a', light: '#cdb99d', eyes: ['#a8ad58', '#a8ad58'], nose: '#b8695a', contrast: 0.8, fur: 'medium', build: 'medium' },
    { name: 'White, odd eyes', pattern: 'solid', coat: '#f1ece3', dark: '#d8d0c4', light: '#f7f3ec', white: '#f3efe7', face: 'most', body: 'all', front: 'whole', hind: 'whole', tip: true, eyes: ['#6fb0df', '#d49a3a'], nose: '#eaa79c', fur: 'long', build: 'medium', head: 'round', ears: { size: 'small' } },
    { name: 'Tortoiseshell', pattern: 'tortoiseshell', coat: '#2b2421', dark: '#1c1817', light: '#6e5644', patch: '#c07a42', eyes: ['#c79c3c', '#c79c3c'], nose: '#5a423b', share: 0.4, seed: 7, fur: 'medium' },
  ],
  patches: [
    { name: 'Calico from a picture', pattern: 'calico', coat: '#1b1719', dark: '#121215', light: '#c9a27c', patch: '#d18f59', white: '#efe9e3', contrast: 1, face: 'half', body: 'belly', chest: true, front: 'whole', hind: 'socks', right: ['pcpcpccp', 'pccpcccp', 'pcwccccp'], marks: [{ at: 'eye', side: 'left', size: 'large', color: 'coat' }, { at: 'cheek', side: 'right', size: 'large', color: 'patch' }, { at: 'forehead', side: 'both', size: 'large', color: 'coat' }, { at: 'eye', side: 'right', size: 'medium', color: 'patch' }, { at: 'nose', side: 'middle', size: 'small', color: 'white' }], eyes: ['#a0a26f', '#a0a26f'], nose: '#b08f88', ears: { left: 'patch', right: 'patch' }, seed: 5 },
    { name: 'Cow cat', pattern: 'solid', coat: '#242120', dark: '#171515', light: '#3d3835', white: '#f2eee7', face: 'half', body: 'low', chest: true, front: 'whole', hind: 'whole', left: ['wwcccwwc', 'wwwccwwc', 'wwwwwwww'], right: ['cwwwcccw', 'cwwwwccw', 'wwwwwwww'], marks: [{ at: 'muzzle', side: 'left', size: 'medium', color: 'coat' }], eyes: ['#a8b25a', '#a8b25a'], nose: '#d99a90', seed: 9 },
    { name: 'Tabby with white', pattern: 'mackerel', coat: '#8f7f6a', dark: '#3a2f28', light: '#cbb79a', white: '#f2ede5', face: 'blaze', body: 'half', chest: true, front: 'whole', hind: 'socks', eyes: ['#a7ab55', '#a7ab55'], nose: '#cf8d80', contrast: 0.9 },
    { name: 'White with a dark cap', pattern: 'solid', coat: '#5b5450', dark: '#3b3634', light: '#857c76', white: '#f3efe8', face: 'most', body: 'all', front: 'whole', hind: 'whole', chest: true, eyes: ['#7fb0d8', '#7fb0d8'], nose: '#e3a79c' },
  ],
  long: [
    { name: 'Maine Coon', pattern: 'classic', coat: '#8f7a5f', dark: '#33281f', light: '#cbb390', white: '#f0eae0', face: 'muzzle', chest: true, front: 'paws', hind: 'paws', eyes: ['#b3a94e', '#b3a94e'], nose: '#b87464', fur: 'long', build: 'stout', head: 'medium', ears: { size: 'large' } },
    { name: 'Blue, medium fur', pattern: 'solid', coat: '#7c7f88', dark: '#565861', light: '#a2a4ab', eyes: ['#d29a35', '#d29a35'], nose: '#5d5a60', fur: 'medium', build: 'stout', head: 'round', ears: { size: 'small' } },
    { name: 'Spotted', pattern: 'spotted', coat: '#a9a49b', dark: '#3c3835', light: '#d5cfc4', eyes: ['#a9bd62', '#a9bd62'], nose: '#b0766a', build: 'slim' },
    { name: 'Ragdoll', pattern: 'colorpoint', coat: '#dfd3c3', dark: '#6d6063', light: '#efe8de', white: '#f5f1ea', face: 'half', chest: true, front: 'paws', hind: 'socks', eyes: ['#79a9d6', '#79a9d6'], nose: '#d99a92', fur: 'long', build: 'stout', head: 'round' },
  ],
};
