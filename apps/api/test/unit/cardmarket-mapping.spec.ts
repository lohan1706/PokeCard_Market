import { cardMatchInfo, correctCardmarketMappings } from '../../scripts/cardmarket-mapping.cjs';

const products = [
  {
    idProduct: 274881,
    name: 'Charizard [Burning Energy | Scorching Whirlwind]',
    idExpansion: 1536,
  },
  {
    idProduct: 274894,
    name: 'Mew [Super Psywave]',
    idExpansion: 1536,
  },
  {
    idProduct: 274895,
    name: 'Mewtwo [Hypnosis | Psychic]',
    idExpansion: 1536,
  },
  {
    idProduct: 274914,
    name: 'Charizard [Tail Smash | Flamethrower]',
    idExpansion: 1536,
  },
  {
    idProduct: 274915,
    name: 'Charizard [Burning Energy | Scorching Whirlwind]',
    idExpansion: 1536,
  },
  {
    idProduct: 274931,
    name: 'Mewtwo [Hypnosis | Psychic]',
    idExpansion: 1536,
  },
  {
    idProduct: 275781,
    name: 'Dusclops [Judgement | Random Curse]',
    idExpansion: 1540,
  },
  {
    idProduct: 275981,
    name: "Team Aqua's Manectric [Power Shift | Thunderspark]",
    idExpansion: 1542,
  },
  { idProduct: 274151, name: 'Brock', idExpansion: 1529 },
  { idProduct: 274202, name: "Brock's Geodude [Call for Friend | Hook Shot]", idExpansion: 1529 },
  { idProduct: 274234, name: 'Brock', idExpansion: 1529 },
];

const sets = [
  { code: 'ecard1', cardmarketExpansionId: 1536 },
  { code: 'en-ex2', cardmarketExpansionId: 1540 },
  { code: 'en-ex4', cardmarketExpansionId: 1542 },
  { code: 'en-gym1', cardmarketExpansionId: 1529 },
];

function card(
  setCode: string,
  number: string,
  englishName: string,
  detail: string | null,
  holo: boolean,
  cardmarket: number,
) {
  return {
    setCode,
    number,
    englishName,
    detail,
    holo,
    variants: [{ code: holo ? 'HOLO' : 'NORMAL', cardmarket }],
  };
}

describe('cardmarket mapping', () => {
  it('reads the English name and attack line from a card file', () => {
    const source = `
      name: { en: "Mewtwo", fr: "Mewtwo" },
      rarity: "Rare",
      attacks: [
        { name: { en: "Hypnosis", fr: "Hypnose" } },
        { name: { en: "Psychic", fr: "Psyko" } },
      ],
      variants: [{ type: "normal", thirdParty: { cardmarket: 274894 } }],
    `;
    expect(cardMatchInfo(source)).toEqual({
      englishName: 'Mewtwo',
      detail: 'Hypnosis | Psychic',
      holo: false,
    });
  });

  it('replaces product ids that belong to another card or set', () => {
    const cards = [
      card('ecard1', '6', 'Charizard', 'Burning Energy | Scorching Whirlwind', true, 274881),
      card('ecard1', '20', 'Mewtwo', 'Hypnosis | Psychic', true, 274895),
      card('ecard1', '39', 'Charizard', 'Tail Smash | Flamethrower', false, 274881),
      card('ecard1', '40', 'Charizard', 'Burning Energy | Scorching Whirlwind', false, 274881),
      card('ecard1', '56', 'Mewtwo', 'Hypnosis | Psychic', false, 274894),
      card('en-ex2', '4', 'Dusclops', 'Judgement | Random Curse', true, 275781),
      card('en-ex4', '4', "Team Aqua's Manectric", 'Power Shift | Thunderspark', true, 275781),
      card('en-gym1', '15', 'Brock', null, true, 274151),
      card('en-gym1', '66', "Brock's Geodude", 'Call for Friend | Hook Shot', false, 274151),
      card('en-gym1', '98', 'Brock', null, false, 274151),
    ];

    correctCardmarketMappings(cards, sets, products);

    const id = (setCode: string, number: string) =>
      cards.find((item) => item.setCode === setCode && item.number === number)?.variants[0]
        ?.cardmarket;

    expect(id('ecard1', '56')).toBe(274931);
    expect(id('ecard1', '20')).toBe(274895);
    expect(id('ecard1', '39')).toBe(274914);
    expect(id('ecard1', '6')).toBe(274881);
    expect(id('ecard1', '40')).toBe(274915);
    expect(id('en-ex2', '4')).toBe(275781);
    expect(id('en-ex4', '4')).toBe(275981);
    expect(id('en-gym1', '15')).toBe(274151);
    expect(id('en-gym1', '98')).toBe(274234);
    expect(id('en-gym1', '66')).toBe(274202);
  });
});
