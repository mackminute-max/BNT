// Beast coats: each beast has a fixed coat number (0-2) matching the arcade engine's
// COATS[species] variants (src/arcade/beasts.js). Names and short descriptions live here so
// management can show them without importing the 3D code. Keep the order in step with beasts.js.
export const COAT_INFO = {
  B01: [['Bay', 'Reddish brown with a dark mane and tail'], ['Black', 'Deep black with a dark mane'], ['Grey', 'Silver grey with darker mane and tail']],
  B02: [['Brown', 'Warm brown with pale antlers'], ['Dark', 'Dark chestnut with a pale muzzle'], ['Pale', 'Sandy and light with cream antlers']],
  B03: [['Copper', 'Coppery red bristle with pale tusks'], ['Black', 'Near-black bristle, ivory tusks'], ['Tawny', 'Tawny gold bristle']],
  B04: [['Golden', 'Golden tan with cream belly and socks'], ['Russet', 'Rich russet with cream socks'], ['Fawn', 'Pale fawn with a soft cream belly']],
  B05: [['Brown', 'Brown fleece with tan horns'], ['Cream', 'Creamy white fleece'], ['Dark', 'Dark charcoal fleece with pale horns']],
  B06: [['Rust', 'Rust-red shaggy hide'], ['Dark', 'Dark brown shaggy hide'], ['Dun', 'Dun, sandy shaggy hide']],
  B07: [['Rust', 'Rust-brown coat with pale underside'], ['Grey', 'Grey timber-wolf coat'], ['Black', 'Black coat with grey muzzle']],
  B08: [['Ember', 'Ember-red scales'], ['Moss', 'Mossy green scales'], ['Tide', 'Deep blue scales']],
  B09: [['Gold', 'Golden hide with cream belly'], ['Sand', 'Sandy hide with pale belly'], ['Dusk', 'Dusky plum-brown hide']],
};
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h = Math.imul(h ^ c.charCodeAt(0), 16777619); } return (h >>> 0); };
export const coatIndex = (identity, seed = '') => {
  const n = identity?.coatIndex;
  return Number.isInteger(n) && n >= 0 && n < 3 ? n : hash('coat:' + seed) % 3; // older identities: stable by id
};
export const coatName = (speciesId, i) => (COAT_INFO[speciesId] ?? COAT_INFO.B01)[i % 3][0];
export const coatLine = (speciesId, i) => { const [n, d] = (COAT_INFO[speciesId] ?? COAT_INFO.B01)[i % 3]; return `${n}: ${d}`; };
export const coatHash = hash;
