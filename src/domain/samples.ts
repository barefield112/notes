import { newId } from './ids';
import type { DecoyNote, ForceList, PerformanceConfig, Settings } from './models';

const RANKS = ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King'];
const SUITS = ['Clubs', 'Hearts', 'Spades', 'Diamonds'];

// A shuffled-looking but fixed order, so the sample reads like a real note.
const CARD_ORDER = [
  '7C', '4H', 'KD', 'AS', '9H', '2C', 'JS', '5D', 'QC', '8S', '3H', '10D', '6C', 'KH', '2S', '9D', 'AH',
  '5C', 'JD', '8H', '4S', '10C', 'QH', '6D', '3S', 'KC', '7H', 'AD', '9S', '2H', 'JC', '5S', '8D', 'QS',
  '4C', '10H', '6S', '3D', 'KS', '9C', '7D', 'AC', '2D', 'JH', '5H', '8C', '4D', '10S', '6H', '3C', 'QD', '7S',
];

function cardName(code: string): string {
  const suitLetter = code.slice(-1);
  const rank = code.slice(0, -1);
  const rankIndex = rank === 'A' ? 0 : rank === 'J' ? 10 : rank === 'Q' ? 11 : rank === 'K' ? 12 : Number(rank) - 1;
  const suit = SUITS['CHSD'.indexOf(suitLetter)];
  return `${RANKS[rankIndex]} of ${suit}`;
}

const CITIES = [
  'Tokyo', 'Paris', 'London', 'New York', 'Sydney', 'Rome', 'Barcelona', 'Istanbul', 'Dubai', 'Singapore',
  'Los Angeles', 'Chicago', 'Toronto', 'Mexico City', 'Rio de Janeiro', 'Buenos Aires', 'Cairo', 'Cape Town',
  'Bangkok', 'Seoul', 'Hong Kong', 'Mumbai', 'Amsterdam', 'Berlin', 'Prague', 'Vienna', 'Lisbon', 'Dublin',
  'Edinburgh', 'Stockholm', 'Copenhagen', 'Oslo', 'Helsinki', 'Athens', 'Venice', 'Florence', 'Madrid',
  'San Francisco', 'Las Vegas', 'Miami', 'Boston', 'Seattle', 'Vancouver', 'Montreal', 'Havana', 'Lima',
  'Marrakesh', 'Nairobi', 'Kyoto', 'Honolulu',
];

const FOODS = [
  'Pizza', 'Sushi', 'Tacos', 'Cheeseburger', 'Pad Thai', 'Lasagna', 'Ramen', 'Fried Chicken', 'Pancakes',
  'Caesar Salad', 'Spaghetti', 'Burrito', 'Dumplings', 'Croissant', 'Steak', 'Lobster', 'Fish and Chips',
  'Curry', 'Paella', 'Hot Dog', 'Bagel', 'Donut', 'Waffles', 'Mac and Cheese', 'Nachos', 'Pho', 'Falafel',
  'Hummus', 'Grilled Cheese', 'Chocolate Cake', 'Apple Pie', 'Ice Cream', 'Cheesecake', 'Brownie', 'Popcorn',
  'Pretzel', 'Quesadilla', 'Burrata', 'Risotto', 'Kebab', 'Gyoza', 'Tiramisu', 'Omelette', 'French Toast',
  'Clam Chowder', 'Meatballs', 'Shrimp Scampi', 'Banana Bread', 'Cinnamon Roll', 'Avocado Toast',
];

const BRANDS = [
  'Nike', 'Adidas', 'Coca-Cola', 'Pepsi', 'Starbucks', "McDonald's", 'Toyota', 'Honda', 'Ford', 'Tesla',
  'Samsung', 'Sony', 'Netflix', 'Disney', 'Amazon', 'Google', 'Microsoft', 'IKEA', 'LEGO', 'Nintendo',
  'Gucci', 'Prada', 'Rolex', 'Chanel', 'Louis Vuitton', 'Levi’s', 'Converse', 'Vans', 'Puma', 'Under Armour',
  'Red Bull', 'Heinz', 'Kellogg’s', 'Oreo', 'Doritos', 'Target', 'Walmart', 'Costco', 'Uber', 'Airbnb',
  'Spotify', 'YouTube', 'Instagram', 'Canon', 'Nikon', 'GoPro', 'Patagonia', 'The North Face', 'Ray-Ban', 'Subaru',
];

function makeList(name: string, spectatorTitle: string, texts: string[], now: number): ForceList {
  return {
    id: newId('list'),
    name,
    spectatorTitle,
    items: texts.map((text) => ({ id: newId('it'), text })),
    createdAt: now,
    updatedAt: now,
  };
}

export function defaultConfig(list: ForceList, now = Date.now()): PerformanceConfig {
  return {
    id: newId('cfg'),
    name: `${list.name}`,
    listId: list.id,
    forceItemId: null,
    range: { min: 1, max: Math.min(50, list.items.length || 1) },
    method: 'random',
    sequence: null,
    pinTop: true,
    topItemId: null,
    visibleCount: null,
    listNote: { title: '', intro: '', pinned: true, daysAgo: 9 },
    inputNote: { title: 'A Quick Thought', pinned: false, daysAgo: 0 },
    acceptNewNotes: true,
    createdAt: now,
    updatedAt: now,
  };
}

export function sampleDecoys(): DecoyNote[] {
  return [
    {
      id: newId('note'),
      title: 'Important Information',
      body: 'Wi-Fi: Sunset_Guest / lemonade42\nCar insurance renews in March\nDentist Thursday 3:30',
      pinned: true,
      daysAgo: 21,
      time: '18:04',
    },
    {
      id: newId('note'),
      title: 'Shopping List',
      body: 'Eggs\nOat milk\nCoffee beans\nSpinach\nPaper towels\nLemons',
      pinned: false,
      daysAgo: 1,
      time: '17:22',
    },
    {
      id: newId('note'),
      title: 'Weekend Plans',
      body: 'Farmers market Saturday morning\nCall Mom\nFinish the book\nDinner reservation at 7',
      pinned: false,
      daysAgo: 3,
      time: '21:10',
    },
    {
      id: newId('note'),
      title: 'Gift Ideas',
      body: 'Dad – new fishing reel\nSarah – candle set\nBen – board game',
      pinned: false,
      daysAgo: 12,
      time: '12:48',
    },
    {
      id: newId('note'),
      title: 'Books to Read',
      body: 'Project Hail Mary\nThe Midnight Library\nAtomic Habits',
      pinned: false,
      daysAgo: 46,
      time: '09:15',
    },
  ];
}

export function sampleData(now = Date.now()) {
  const cards = makeList('Playing Cards', 'List of Cards', CARD_ORDER.map(cardName), now);
  const cities = makeList('Cities', 'Places to Visit', CITIES, now);
  const foods = makeList('Foods', 'Favorite Foods', FOODS, now);
  const brands = makeList('Brands', 'Brands', BRANDS, now);

  const byText = (l: ForceList, t: string) => l.items.find((i) => i.text === t)?.id ?? null;

  const cfgCards = { ...defaultConfig(cards, now), name: 'Cards – Queen of Hearts', forceItemId: byText(cards, 'Queen of Hearts') };
  const cfgParis = { ...defaultConfig(cities, now), name: 'Cities – Paris', forceItemId: byText(cities, 'Paris'), method: 'preserve' };
  const cfgTokyo = { ...defaultConfig(cities, now), name: 'Cities – Tokyo', forceItemId: byText(cities, 'Tokyo'), method: 'cyclic' };
  const cfgFood = { ...defaultConfig(foods, now), name: 'Foods – Pizza', forceItemId: byText(foods, 'Pizza') };
  const cfgBrand = { ...defaultConfig(brands, now), name: 'Brands – Nike', forceItemId: byText(brands, 'Nike') };

  const settings: Settings = {
    folderTitle: 'Notes',
    subtitle: '',
    showFolderLine: false,
    folderName: 'Notes',
    appearance: 'dark',
    pin: '',
    showFormatBar: true,
    secretReset: true,
    resetOnReload: true,
    decoyNotes: sampleDecoys(),
    activeConfigId: cfgCards.id,
  };

  return {
    lists: [cards, cities, foods, brands],
    configs: [cfgCards, cfgParis, cfgTokyo, cfgFood, cfgBrand] as PerformanceConfig[],
    settings,
  };
}
