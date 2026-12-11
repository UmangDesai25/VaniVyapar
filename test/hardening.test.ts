import assert from 'assert';
import {
  toPaisa,
  fromPaisa,
  addRupees,
  subRupees,
  mulQtyPaisa,
  calcExclusiveGstPaisa,
  extractInclusiveGstPaisa,
  calcWeightedAvgBuyRupees,
  generateIdempotencyUUID,
} from '../src/utils/moneyMath';
import { parseBillingCommand, parseBillingCommands, wordsToNumbers } from '../src/utils/nlpParser';
import type { Product } from '../src/types';

const catalog: Product[] = [
  {
    id: 'prod_1',
    name: 'Balaji Masala Wafers',
    aliases: ['balaji masala', 'masala wafers'],
    buyingPrice: 8,
    sellingPrice: 10,
    stock: 40,
    unit: 'pkt',
    gstRate: 12,
  },
  {
    id: 'prod_2',
    name: 'Parle-G Gold Biscuit',
    aliases: ['parle g', 'parle', 'biscuit'],
    buyingPrice: 4,
    sellingPrice: 5,
    stock: 60,
    unit: 'pkt',
    gstRate: 18,
  },
  {
    id: 'prod_4',
    name: 'Maggi 2-Minute Noodles',
    aliases: ['maggi', 'noodles'],
    buyingPrice: 11.5,
    sellingPrice: 14,
    stock: 35,
    unit: 'pkt',
    gstRate: 12,
  },
  {
    id: 'prod_sugar',
    name: 'Sugar Cheeni',
    aliases: ['cheeni', 'sugar', 'khand'],
    buyingPrice: 40,
    sellingPrice: 46,
    stock: 50,
    unit: 'kg',
    gstRate: 5,
  },
  {
    id: 'prod_dal',
    name: 'Toor Dal',
    aliases: ['dal', 'toor dal'],
    buyingPrice: 120,
    sellingPrice: 140,
    stock: 30,
    unit: 'kg',
    gstRate: 5,
  },
  {
    id: 'prod_oil',
    name: 'Sunflower Oil',
    aliases: ['oil', 'tel'],
    buyingPrice: 110,
    sellingPrice: 130,
    stock: 20,
    unit: 'L',
    gstRate: 5,
  },
];

console.log('🧪 Running VaniVyapar Hardening Verification Suite...\n');

// 1. Integer-paisa math (Zero float drift)
{
  assert.strictEqual(addRupees(0.1, 0.2), 0.3);
  assert.strictEqual(subRupees(100.1, 0.2), 99.9);
  assert.strictEqual(mulQtyPaisa(46, 0.25), 1150);

  // Odd paisa CGST + SGST split invariant
  const split = calcExclusiveGstPaisa(1010, 5, 'intra'); // 5% of 1010 = 50.5 -> 51 paisa
  assert.strictEqual(split.gstPaisa, 51);
  assert.strictEqual(split.cgstPaisa + split.sgstPaisa, split.gstPaisa);
  assert.strictEqual(split.igstPaisa, 0);

  const inclusive = extractInclusiveGstPaisa(10000, 18, 'intra');
  assert.strictEqual(inclusive.taxablePaisa + inclusive.gstPaisa, 10000);

  const wAvg = calcWeightedAvgBuyRupees(40, 8, 10, 100);
  assert.strictEqual(wAvg, 8.4);

  const u1 = generateIdempotencyUUID();
  const u2 = generateIdempotencyUUID();
  assert.notStrictEqual(u1, u2);
  assert.ok(u1.length >= 32);
  console.log('✔ 1. Integer-paisa math, odd-paisa GST split, weighted avg & UUID idempotency verified.');
}

// 2. Kathiawadi Gujarati & Hindi numbers + fractions + unit conversions
{
  assert.strictEqual(wordsToNumbers('એક કિલો sugar'), '1 કિલો sugar');
  assert.strictEqual(wordsToNumbers('બે maggi'), '2 maggi');
  assert.strictEqual(wordsToNumbers('ત્રણ parle g'), '3 parle g');

  const gujHalf = parseBillingCommand('અડધો કિલો cheeni', catalog);
  assert.strictEqual(gujHalf.type, 'add_item');
  assert.strictEqual(gujHalf.matchedProduct?.id, 'prod_sugar');
  assert.strictEqual(gujHalf.qty, 0.5);
  assert.strictEqual(gujHalf.unit, 'kg');

  const gujPaav = parseBillingCommand('પા કિલો dal', catalog);
  assert.strictEqual(gujPaav.matchedProduct?.id, 'prod_dal');
  assert.strictEqual(gujPaav.qty, 0.25);
  assert.strictEqual(gujPaav.unit, 'kg');

  const gujPauna = parseBillingCommand('પોણો કિલો cheeni', catalog);
  assert.strictEqual(gujPauna.qty, 0.75);

  const gujDedh = parseBillingCommand('દોઢ કિલો dal', catalog);
  assert.strictEqual(gujDedh.qty, 1.5);

  const gujDhai = parseBillingCommand('અઢી લિટર oil', catalog);
  assert.strictEqual(gujDhai.matchedProduct?.id, 'prod_oil');
  assert.strictEqual(gujDhai.qty, 2.5);
  assert.strictEqual(gujDhai.unit, 'L');

  const romGuj = parseBillingCommand('be maggi aur tran parle g', catalog);
  const multi = parseBillingCommands('be maggi aur tran parle g', catalog);
  assert.strictEqual(multi.length, 2);
  assert.strictEqual(multi[0].matchedProduct?.id, 'prod_4');
  assert.strictEqual(multi[0].qty, 2);
  assert.strictEqual(multi[1].matchedProduct?.id, 'prod_2');
  assert.strictEqual(multi[1].qty, 3);
  assert.ok(romGuj);

  const gmToKg = parseBillingCommand('250 gram dal', catalog);
  assert.strictEqual(gmToKg.qty, 0.25);
  assert.strictEqual(gmToKg.unit, 'kg');

  const mlToL = parseBillingCommand('500 ml oil', catalog);
  assert.strictEqual(mlToL.qty, 0.5);
  assert.strictEqual(mlToL.unit, 'L');

  console.log('✔ 2. Kathiawadi Gujarati, Hindi fractions & gm->kg / ml->L conversions verified.');
}

// 3. Persistent merchantVocabAliases + Phonetic ambiguities + Wapas Liya returns
{
  const aliases = { 'kathiawadi khand': 'prod_sugar' };
  const aliasRes = parseBillingCommand('2 kilo kathiawadi khand', catalog, 'gu-IN', aliases);
  assert.strictEqual(aliasRes.type, 'add_item');
  assert.strictEqual(aliasRes.matchedProduct?.id, 'prod_sugar');
  assert.strictEqual(aliasRes.matchedByMerchantAlias, true);
  assert.strictEqual(aliasRes.matchScore, 1.0);
  assert.strictEqual(aliasRes.qty, 2);

  const ambig15 = parseBillingCommand('15 parle g', catalog);
  assert.strictEqual(ambig15.anomaly?.originalQty, 15);
  assert.strictEqual(ambig15.anomaly?.alternateQty, 50);

  const ambig13 = parseBillingCommand('13 maggi', catalog);
  assert.strictEqual(ambig13.anomaly?.originalQty, 13);
  assert.strictEqual(ambig13.anomaly?.alternateQty, 30);

  const retCmd = parseBillingCommand('2 maggi wapas liya', catalog);
  assert.strictEqual(retCmd.type, 'add_item');
  assert.strictEqual(retCmd.isReturn, true);
  assert.strictEqual(retCmd.matchedProduct?.id, 'prod_4');
  assert.strictEqual(retCmd.qty, 2);

  console.log('✔ 3. Merchant vocab aliases, phonetic ambiguity detection & "wapas liya" return parser verified.');
}

console.log('\n🎉 ALL HARDENING CHECKS PASSED!');
