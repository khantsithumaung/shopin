// Used by the admin-only "Load sample products" button. Prices in Thai baht.
// Real products come from Admin → Import from Shopee.
const p = (name, category, price, oldPrice, emoji, rating, sold, trending, highlights) => ({
  name, category, price, oldPrice, emoji, rating, sold, trending, highlights, active: true, source: "sample",
});

export const sampleProducts = [
  p("Trail Runner Shoes", "Shoes", 1290, 1890, "👟", 4.6, 3200, true, ["Breathable mesh upper", "Cushioned EVA midsole", "Grippy rubber outsole"]),
  p("Canvas Low Tops", "Shoes", 590, 790, "👞", 4.7, 1400, false, ["Cotton canvas", "Padded insole", "Unisex sizing"]),
  p("Waxed Daypack 20L", "Bags", 990, 1390, "🎒", 4.8, 2600, true, ["Water-resistant waxed canvas", "Padded 15.6\" laptop sleeve", "Hidden back pocket"]),
  p("Weekender Tote", "Bags", 690, 890, "👜", 4.5, 950, false, ["Fits a weekend's packing", "Zip top", "Inner pockets"]),
  p("Wireless Earbuds", "Tech", 890, 1490, "🎧", 4.8, 15400, true, ["Bluetooth 5.3", "30 h battery with case", "ENC call mic"]),
  p("Mechanical Keyboard 68", "Tech", 1590, 2290, "⌨️", 4.9, 1800, false, ["Hot-swappable switches", "USB-C + Bluetooth", "Thai/English keycaps"]),
  p("Smart Watch AMOLED", "Tech", 1890, 2990, "⌚", 4.7, 8200, true, ["1.96\" AMOLED screen", "Heart-rate & SpO2", "7-day battery"]),
  p("Ceramic Pour-over Set", "Home", 490, 690, "☕", 4.9, 2100, false, ["Ceramic dripper + server", "Makes 1–4 cups", "Dishwasher safe"]),
  p("LED Desk Lamp", "Home", 390, 590, "💡", 4.8, 4300, false, ["Touch dimmer, 3 colour modes", "Eye-care, no flicker", "USB powered"]),
  p("Linen Overshirt", "Clothing", 790, 1090, "👕", 4.6, 1750, false, ["Linen-cotton blend", "Relaxed fit", "Sizes S–XL"]),
  p("Rain Shell Jacket", "Clothing", 1190, 1790, "🧥", 4.7, 2900, true, ["Packable, water-repellent", "Adjustable hood", "Sizes S–XXL"]),
  p("Round Sunglasses", "Accessories", 390, 590, "🕶️", 4.5, 2200, false, ["Polarized UV400 lenses", "Metal frame", "Case included"]),
];

export const categoryEmoji = {
  All: "🛍️",
  Shoes: "👟",
  Bags: "🎒",
  Tech: "🎧",
  Home: "🏠",
  Clothing: "👕",
  Accessories: "🕶️",
  Beauty: "💄",
  Toys: "🧸",
  Sports: "⚽",
};
