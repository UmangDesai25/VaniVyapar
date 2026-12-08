import { Product } from '../types';

export interface GstSlabMatch {
  keyword: string;
  gstRate: number;
  hsnCode: string;
  category: string;
  note: string;
}

export const STANDARD_GST_RATES = [0, 3, 5, 12, 18, 28] as const;

export const INDIA_GST_CATALOG: GstSlabMatch[] = [
  // 0% Exempt Essentials & Fresh Produce
  { keyword: 'fresh milk', gstRate: 0, hsnCode: '0401', category: 'Dairy (Fresh)', note: 'Fresh / pasteurized milk attracts 0% GST' },
  { keyword: 'taaza milk', gstRate: 0, hsnCode: '0401', category: 'Dairy (Fresh)', note: 'Fresh milk pouch attracts 0% GST' },
  { keyword: 'amul milk', gstRate: 0, hsnCode: '0401', category: 'Dairy (Fresh)', note: 'Fresh pasteurized milk attracts 0% GST' },
  { keyword: 'milk', gstRate: 0, hsnCode: '0401', category: 'Dairy', note: 'Fresh milk is 0% GST (condensed/flavoured is 12%/18%)' },
  { keyword: 'curd', gstRate: 0, hsnCode: '0403', category: 'Dairy', note: 'Unpackaged fresh curd / lassi is 0% GST (pre-packaged 5%)' },
  { keyword: 'dahi', gstRate: 0, hsnCode: '0403', category: 'Dairy', note: 'Fresh dahi is 0% GST (pre-packaged labelled 5%)' },
  { keyword: 'salt', gstRate: 0, hsnCode: '2501', category: 'Grocery Essentials', note: 'Common / iodized table salt attracts 0% GST' },
  { keyword: 'bread', gstRate: 0, hsnCode: '1905', category: 'Bakery', note: 'Plain bread attracts 0% GST (pizza/branded buns may differ)' },
  { keyword: 'egg', gstRate: 0, hsnCode: '0407', category: 'Essentials', note: 'Fresh eggs attract 0% GST' },
  { keyword: 'fruit', gstRate: 0, hsnCode: '0800', category: 'Produce', note: 'Fresh fruits & vegetables attract 0% GST' },
  { keyword: 'vegetable', gstRate: 0, hsnCode: '0700', category: 'Produce', note: 'Fresh vegetables attract 0% GST' },

  // 5% Packaged Staples, Grains, Edible Oil, Spices & Tea/Coffee
  { keyword: 'rice', gstRate: 5, hsnCode: '1006', category: 'Grains (Pre-packaged)', note: 'Pre-packaged & labelled rice attracts 5% GST' },
  { keyword: 'atta', gstRate: 5, hsnCode: '1101', category: 'Flour (Pre-packaged)', note: 'Pre-packaged wheat flour / atta attracts 5% GST' },
  { keyword: 'besan', gstRate: 5, hsnCode: '1106', category: 'Flour', note: 'Pre-packaged besan / gram flour attracts 5% GST' },
  { keyword: 'dal', gstRate: 5, hsnCode: '0713', category: 'Pulses', note: 'Pre-packaged & labelled pulses / dal attract 5% GST' },
  { keyword: 'sugar', gstRate: 5, hsnCode: '1701', category: 'Grocery', note: 'Sugar & jaggery attract 5% GST' },
  { keyword: 'tea', gstRate: 5, hsnCode: '0902', category: 'Beverages', note: 'Packaged tea leaves attract 5% GST' },
  { keyword: 'chai', gstRate: 5, hsnCode: '0902', category: 'Beverages', note: 'Packaged tea leaves attract 5% GST' },
  { keyword: 'coffee', gstRate: 5, hsnCode: '0901', category: 'Beverages', note: 'Roasted coffee beans 5% (instant coffee is 18%)' },
  { keyword: 'oil', gstRate: 5, hsnCode: '1507', category: 'Edible Oil', note: 'Cooking & edible oils attract 5% GST' },
  { keyword: 'paneer', gstRate: 5, hsnCode: '0406', category: 'Dairy', note: 'Pre-packaged & labelled paneer attracts 5% GST' },
  { keyword: 'spice', gstRate: 5, hsnCode: '0910', category: 'Spices', note: 'Spices & whole/ground masala attract 5% GST' },
  { keyword: 'haldi', gstRate: 5, hsnCode: '0910', category: 'Spices', note: 'Turmeric & packaged spices attract 5% GST' },
  { keyword: 'apparel', gstRate: 5, hsnCode: '6205', category: 'Clothing', note: 'Garments <= ₹1,000 attract 5% GST (> ₹1,000 attract 12%)' },
  { keyword: 'shirt', gstRate: 5, hsnCode: '6205', category: 'Clothing', note: 'Apparel <= ₹1,000 is 5% GST (> ₹1,000 is 12%)' },

  // 12% Namkeen/Wafers, Instant Noodles, Butter/Ghee, Pharma & Notebooks
  { keyword: 'masala wafers', gstRate: 12, hsnCode: '2106', category: 'Snacks & Namkeen', note: 'Packaged namkeen, wafers & chips attract 12% GST' },
  { keyword: 'wafers', gstRate: 12, hsnCode: '2106', category: 'Namkeen & Chips', note: 'Packaged namkeen, wafers & extruded snacks attract 12% GST' },
  { keyword: 'balaji', gstRate: 12, hsnCode: '2106', category: 'Snacks & Namkeen', note: 'Packaged namkeen / wafers attract 12% GST' },
  { keyword: 'kurkure', gstRate: 12, hsnCode: '2106', category: 'Snacks & Namkeen', note: 'Extruded savoury snacks attract 12% GST' },
  { keyword: 'lays', gstRate: 12, hsnCode: '2005', category: 'Snacks & Chips', note: 'Packaged potato chips attract 12% GST' },
  { keyword: 'chips', gstRate: 12, hsnCode: '2005', category: 'Snacks & Chips', note: 'Packaged chips & namkeen attract 12% GST' },
  { keyword: 'namkeen', gstRate: 12, hsnCode: '2106', category: 'Snacks', note: 'Packaged namkeen / bhujia attracts 12% GST' },
  { keyword: 'noodles', gstRate: 12, hsnCode: '1902', category: 'Instant Food', note: 'Instant noodles, pasta & vermicelli attract 12% GST' },
  { keyword: 'maggi', gstRate: 12, hsnCode: '1902', category: 'Instant Food', note: 'Instant noodles attract 12% GST' },
  { keyword: 'yippee', gstRate: 12, hsnCode: '1902', category: 'Instant Food', note: 'Instant noodles attract 12% GST' },
  { keyword: 'pasta', gstRate: 12, hsnCode: '1902', category: 'Instant Food', note: 'Packaged pasta attracts 12% GST' },
  { keyword: 'butter', gstRate: 12, hsnCode: '0405', category: 'Dairy', note: 'Butter, ghee & cheese attract 12% GST' },
  { keyword: 'ghee', gstRate: 12, hsnCode: '0405', category: 'Dairy', note: 'Ghee attracts 12% GST' },
  { keyword: 'cheese', gstRate: 12, hsnCode: '0406', category: 'Dairy', note: 'Processed cheese attracts 12% GST' },
  { keyword: 'medicine', gstRate: 12, hsnCode: '3004', category: 'Pharma', note: 'Formulated medicines & tablets typically attract 12% GST' },
  { keyword: 'tablet', gstRate: 12, hsnCode: '3004', category: 'Pharma', note: 'Pharmaceutical tablets typically attract 12% GST' },
  { keyword: 'syrup', gstRate: 12, hsnCode: '3004', category: 'Pharma', note: 'Medicinal syrups typically attract 12% GST' },
  { keyword: 'paracetamol', gstRate: 12, hsnCode: '3004', category: 'Pharma', note: 'Common formulations attract 12% GST' },
  { keyword: 'notebook', gstRate: 12, hsnCode: '4820', category: 'Stationery', note: 'Exercise books & notebooks attract 12% GST' },
  { keyword: 'masala', gstRate: 5, hsnCode: '0910', category: 'Spices', note: 'Packaged spices / masala attract 5% GST' },

  // 18% Biscuits, Confectionery, Personal Care, Water Bottles & Hardware/Electronics
  { keyword: 'biscuit', gstRate: 18, hsnCode: '1905', category: 'Bakery / Biscuits', note: 'Packaged biscuits & cookies attract 18% GST' },
  { keyword: 'parle', gstRate: 18, hsnCode: '1905', category: 'Bakery / Biscuits', note: 'Packaged biscuits attract 18% GST' },
  { keyword: 'oreo', gstRate: 18, hsnCode: '1905', category: 'Bakery / Biscuits', note: 'Cream & packaged biscuits attract 18% GST' },
  { keyword: 'cookie', gstRate: 18, hsnCode: '1905', category: 'Bakery / Biscuits', note: 'Packaged cookies attract 18% GST' },
  { keyword: 'chocolate', gstRate: 18, hsnCode: '1806', category: 'Confectionery', note: 'Chocolates & cocoa products attract 18% GST' },
  { keyword: 'dairy milk', gstRate: 18, hsnCode: '1806', category: 'Confectionery', note: 'Milk chocolates attract 18% GST' },
  { keyword: 'cadbury', gstRate: 18, hsnCode: '1806', category: 'Confectionery', note: 'Chocolates attract 18% GST' },
  { keyword: 'ice cream', gstRate: 18, hsnCode: '2105', category: 'Dairy / Frozen', note: 'Ice cream attracts 18% GST' },
  { keyword: 'soap', gstRate: 18, hsnCode: '3401', category: 'Personal Care', note: 'Bath soaps & washing detergents attract 18% GST' },
  { keyword: 'detergent', gstRate: 18, hsnCode: '3402', category: 'Personal Care', note: 'Detergent powder & bars attract 18% GST' },
  { keyword: 'shampoo', gstRate: 18, hsnCode: '3305', category: 'Personal Care', note: 'Hair care & shampoo attract 18% GST' },
  { keyword: 'toothpaste', gstRate: 18, hsnCode: '3306', category: 'Personal Care', note: 'Toothpaste & oral care attract 18% GST' },
  { keyword: 'water', gstRate: 18, hsnCode: '2201', category: 'Beverages', note: 'Packaged drinking / mineral water attracts 18% GST' },
  { keyword: 'pen', gstRate: 18, hsnCode: '9608', category: 'Stationery', note: 'Ballpoint & gel pens attract 18% GST' },
  { keyword: 'cable', gstRate: 18, hsnCode: '8544', category: 'Electronics', note: 'USB cables, wires & accessories attract 18% GST' },
  { keyword: 'charger', gstRate: 18, hsnCode: '8504', category: 'Electronics', note: 'Chargers & adapters attract 18% GST' },
  { keyword: 'mobile', gstRate: 18, hsnCode: '8517', category: 'Electronics', note: 'Mobile phones & accessories attract 18% GST' },
  { keyword: 'hardware', gstRate: 18, hsnCode: '7318', category: 'Hardware', note: 'Screws, bolts, tools & fittings attract 18% GST' },
  { keyword: 'paint', gstRate: 18, hsnCode: '3209', category: 'Hardware', note: 'Paints & varnishes attract 18% GST' },
  { keyword: 'salon', gstRate: 18, hsnCode: '9997', category: 'Services', note: 'Salon & beauty services attract 18% GST' },

  // 28% Aerated Drinks
  { keyword: 'cold drink', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Aerated soft drinks attract 28% GST (+ Cess)' },
  { keyword: 'coca cola', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Carbonated soft drinks attract 28% GST' },
  { keyword: 'pepsi', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Carbonated soft drinks attract 28% GST' },
  { keyword: 'sprite', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Carbonated soft drinks attract 28% GST' },
  { keyword: 'thums up', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Carbonated soft drinks attract 28% GST' },
  { keyword: 'soda', gstRate: 28, hsnCode: '2202', category: 'Aerated Beverages', note: 'Carbonated drinks attract 28% GST' }
];

export function suggestGstForProduct(productName: string, category?: string): GstSlabMatch {
  const haystack = `${productName} ${category || ''}`.toLowerCase();
  for (const entry of INDIA_GST_CATALOG) {
    if (haystack.includes(entry.keyword)) {
      return entry;
    }
  }
  const cat = (category || '').toLowerCase();
  if (cat.includes('dairy')) return { keyword: 'dairy', gstRate: 5, hsnCode: '0401', category: 'Dairy', note: 'Standard dairy slab (0% fresh, 5–12% processed)' };
  if (cat.includes('pharma') || cat.includes('medical')) return { keyword: 'pharma', gstRate: 12, hsnCode: '3004', category: 'Pharma', note: 'Standard pharmaceutical GST slab (12%)' };
  if (cat.includes('snack')) return { keyword: 'snacks', gstRate: 12, hsnCode: '2106', category: 'Snacks', note: 'Packaged namkeen / wafers slab (12%)' };
  if (cat.includes('bakery')) return { keyword: 'bakery', gstRate: 18, hsnCode: '1905', category: 'Bakery', note: 'Biscuits / baked goods slab (18%)' };
  if (cat.includes('instant')) return { keyword: 'instant', gstRate: 12, hsnCode: '1902', category: 'Instant Food', note: 'Instant noodles / ready food slab (12%)' };
  if (cat.includes('beverage')) return { keyword: 'beverages', gstRate: 18, hsnCode: '2202', category: 'Beverages', note: 'Packaged beverages slab (18%, aerated 28%)' };

  return {
    keyword: 'general',
    gstRate: 18,
    hsnCode: '2106',
    category: category || 'General Retail',
    note: 'Default standard retail GST rate (18%) — tap GST % to adjust if exempt/essential'
  };
}

/**
 * Ensures every product in a catalog has an analyzed gstRate & hsnCode
 * without overwriting rates that the merchant already set.
 */
export function analyzeCatalogGst(products: Product[]): Product[] {
  return products.map(p => {
    const suggestion = suggestGstForProduct(p.name, p.category);
    return {
      ...p,
      gstRate: typeof p.gstRate === 'number' ? p.gstRate : suggestion.gstRate,
      hsnCode: p.hsnCode || suggestion.hsnCode
    };
  });
}
