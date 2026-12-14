import './wardrobe.css';

// Each row follows the five 128px tiles of wardrobe.webp.
const tiles = [
  'cartoon-male',
  'cartoon-female',
  'cartoon-elf',
  'cartoon-swept',
  'cartoon-bob',
  'cartoon-twins',
  'cartoon-curls',
  'cartoon-blue',
  'cartoon-overalls',
  'cartoon-forest',
  'cartoon-stripe',
  'cartoon-berry',
  'bow',
  'satchel',
  'beret',
  'wings',
  'glasses',
  'cat',
  'dog',
  'rabbit',
  'default-cartoon-male',
  'default-cartoon-female',
  'default-cartoon-elf',
];
export function ItemArt({ id }: { id: string | null }) {
  const i = id ? tiles.indexOf(id) : -1;
  if (i < 0)
    return (
      <span className="ward-art ward-none" aria-hidden="true">
        ∅
      </span>
    );
  return (
    <span
      aria-hidden="true"
      className="ward-art"
      style={{
        backgroundPosition: [(i % 5) * 25 + '%', (Math.floor(i / 5) * 100) / 4 + '%'].join(' '),
        clipPath: i >= 17 && i < 20 ? 'inset(4% 3% 0 3%)' : undefined,
      }}
    />
  );
}
