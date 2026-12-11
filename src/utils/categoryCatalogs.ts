import { Product, ShopCategory, Bill, StockLeakageRecord, UdhaarEntry } from '../types';

const NOW_ISO = '2026-12-01T08:00:00.000Z';

export const CATEGORY_CATALOGS: Record<ShopCategory, Product[]> = {
  'Kirana & Grocery': [
    {
      id: 'prod_1',
      name: 'Balaji Masala Wafers',
      aliases: ['balaji masala', 'masala wafers', 'balaji wafer', 'balaji wafers', 'masala wafer'],
      buyingPrice: 8.0,
      sellingPrice: 10.0,
      stock: 40,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: '2106',
      barcode: '8906010501129',
      unit: 'pkt',
      category: 'Snacks',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_2',
      name: 'Parle-G Gold Biscuit',
      aliases: ['parle g', 'parle', 'parle biscuit', 'parle-g', 'gold biscuit'],
      buyingPrice: 4.0,
      sellingPrice: 5.0,
      stock: 60,
      lowStockThreshold: 10,
      gstRate: 18,
      hsnCode: '1905',
      barcode: '8901719101014',
      unit: 'pkt',
      category: 'Bakery',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_3',
      name: 'Amul Taaza Milk 500ml',
      aliases: ['amul milk', 'milk', 'amul taaza', 'taaza milk', 'amul doodh', 'doodh'],
      buyingPrice: 25.0,
      sellingPrice: 28.0,
      stock: 20,
      lowStockThreshold: 5,
      gstRate: 0,
      hsnCode: '0401',
      barcode: '8901262010016',
      unit: 'pkt',
      category: 'Dairy',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_4',
      name: 'Maggi 2-Minute Noodles',
      aliases: ['maggi', 'noodles', 'maggie', 'maggi noodles'],
      buyingPrice: 11.5,
      sellingPrice: 14.0,
      stock: 35,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: '1902',
      barcode: '8901058851229',
      unit: 'pkt',
      category: 'Instant Food',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_k5',
      name: 'Tata Salt 1kg',
      aliases: ['tata salt', 'salt', 'namak'],
      buyingPrice: 22.0,
      sellingPrice: 28.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 0,
      hsnCode: '2501',
      barcode: '8904043901015',
      unit: 'kg',
      category: 'Grocery Essentials',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_k6',
      name: 'Fortune Sunflower Oil 1L',
      aliases: ['sunflower oil', 'fortune oil', 'cooking oil', 'tel'],
      buyingPrice: 118.0,
      sellingPrice: 135.0,
      stock: 18,
      lowStockThreshold: 4,
      gstRate: 5,
      hsnCode: '1507',
      barcode: '8906007280019',
      unit: 'L',
      category: 'Edible Oil',
      lastUpdated: NOW_ISO
    }
  ],

  'Pharmacy & Medical': [
    {
      id: 'prod_ph1',
      name: 'Dolo 650 Paracetamol Strip',
      aliases: ['dolo', 'dolo 650', 'paracetamol', 'fever tablet'],
      buyingPrice: 22.0,
      sellingPrice: 30.0,
      stock: 50,
      lowStockThreshold: 10,
      gstRate: 12,
      hsnCode: '3004',
      barcode: '8904091100125',
      unit: 'strip',
      category: 'Medicines',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_ph2',
      name: 'Benadryl Cough Syrup 100ml',
      aliases: ['cough syrup', 'benadryl', 'syrup', 'khansi dawa'],
      buyingPrice: 92.0,
      sellingPrice: 118.0,
      stock: 24,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: '3004',
      barcode: '8901012115019',
      unit: 'btl',
      category: 'Syrups',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_ph3',
      name: 'Dettol Antiseptic Liquid 100ml',
      aliases: ['dettol', 'antiseptic', 'antiseptic liquid'],
      buyingPrice: 54.0,
      sellingPrice: 68.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 18,
      hsnCode: '3004',
      barcode: '8901396111011',
      unit: 'btl',
      category: 'First Aid',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_ph4',
      name: 'ORS Hydration Pack',
      aliases: ['ors', 'electral', 'hydration', 'glucose pack'],
      buyingPrice: 15.0,
      sellingPrice: 22.0,
      stock: 60,
      lowStockThreshold: 10,
      gstRate: 18,
      hsnCode: '2106',
      barcode: '8904157300118',
      unit: 'pkt',
      category: 'Hydration',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_ph5',
      name: 'Cotton Bandage Roll',
      aliases: ['bandage', 'cotton roll', 'patti', 'gauze'],
      buyingPrice: 18.0,
      sellingPrice: 25.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 12,
      hsnCode: '3005',
      barcode: '8906024100219',
      unit: 'pcs',
      category: 'Surgical',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_ph6',
      name: 'Digital Thermometer',
      aliases: ['thermometer', 'fever meter', 'digital thermometer'],
      buyingPrice: 145.0,
      sellingPrice: 210.0,
      stock: 12,
      lowStockThreshold: 3,
      gstRate: 18,
      hsnCode: '9025',
      barcode: '8904008901142',
      unit: 'pcs',
      category: 'Devices',
      lastUpdated: NOW_ISO
    }
  ],

  'Hardware & Electrical': [
    {
      id: 'prod_hw1',
      name: 'Asian Paints Emulsion 1L',
      aliases: ['asian paints', 'paint', 'wall paint', 'emulsion'],
      buyingPrice: 290.0,
      sellingPrice: 360.0,
      stock: 20,
      lowStockThreshold: 4,
      gstRate: 18,
      hsnCode: '3209',
      barcode: '8901850101018',
      unit: 'L',
      category: 'Paints',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_hw2',
      name: 'UltraTech Cement 50kg Bag',
      aliases: ['cement', 'ultratech cement', 'cement bag'],
      buyingPrice: 335.0,
      sellingPrice: 385.0,
      stock: 45,
      lowStockThreshold: 10,
      gstRate: 28,
      hsnCode: '2523',
      barcode: '8906035100116',
      unit: 'bag',
      category: 'Building Material',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_hw3',
      name: '1-Inch PVC Pipe 10ft',
      aliases: ['pvc pipe', 'pipe', 'plumbing pipe'],
      buyingPrice: 165.0,
      sellingPrice: 220.0,
      stock: 35,
      lowStockThreshold: 6,
      gstRate: 18,
      hsnCode: '3917',
      barcode: '8906044200105',
      unit: 'pcs',
      category: 'Plumbing',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_hw4',
      name: '6A Modular Electric Switch',
      aliases: ['switch', 'modular switch', 'electric switch', 'button'],
      buyingPrice: 28.0,
      sellingPrice: 45.0,
      stock: 80,
      lowStockThreshold: 15,
      gstRate: 18,
      hsnCode: '8536',
      barcode: '8901762300109',
      unit: 'pcs',
      category: 'Electrical',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_hw5',
      name: '1.5mm Copper Wire Coil',
      aliases: ['copper wire', 'wire coil', 'cable', 'electric wire'],
      buyingPrice: 1120.0,
      sellingPrice: 1380.0,
      stock: 15,
      lowStockThreshold: 3,
      gstRate: 18,
      hsnCode: '8544',
      barcode: '8901762400212',
      unit: 'coil',
      category: 'Electrical',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_hw6',
      name: 'Fevicol Waterproof 500g',
      aliases: ['fevicol', 'glue', 'adhesive', 'wood glue'],
      buyingPrice: 145.0,
      sellingPrice: 185.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '3506',
      barcode: '8901860110508',
      unit: 'jar',
      category: 'Adhesives',
      lastUpdated: NOW_ISO
    }
  ],

  'Clothing & Apparel': [
    {
      id: 'prod_cl1',
      name: 'Cotton Formal Shirt',
      aliases: ['formal shirt', 'cotton shirt', 'shirt'],
      buyingPrice: 420.0,
      sellingPrice: 650.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 5,
      hsnCode: '6205',
      barcode: '8907001100112',
      unit: 'pcs',
      category: 'Menswear',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cl2',
      name: 'Round Neck T-Shirt',
      aliases: ['tshirt', 't-shirt', 'tee'],
      buyingPrice: 190.0,
      sellingPrice: 320.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 5,
      hsnCode: '6109',
      barcode: '8907001100228',
      unit: 'pcs',
      category: 'Casual Wear',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cl3',
      name: 'Denim Jeans Pant',
      aliases: ['jeans', 'denim', 'jeans pant'],
      buyingPrice: 780.0,
      sellingPrice: 1199.0,
      stock: 22,
      lowStockThreshold: 4,
      gstRate: 12,
      hsnCode: '6203',
      barcode: '8907001100334',
      unit: 'pcs',
      category: 'Bottomwear',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cl4',
      name: 'Printed Cotton Kurti',
      aliases: ['kurti', 'cotton kurti', 'ladies kurti'],
      buyingPrice: 340.0,
      sellingPrice: 540.0,
      stock: 28,
      lowStockThreshold: 5,
      gstRate: 5,
      hsnCode: '6206',
      barcode: '8907001100440',
      unit: 'pcs',
      category: 'Womenswear',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cl5',
      name: 'Banarasi Silk Saree',
      aliases: ['saree', 'silk saree', 'banarasi saree'],
      buyingPrice: 1350.0,
      sellingPrice: 1950.0,
      stock: 14,
      lowStockThreshold: 3,
      gstRate: 5,
      hsnCode: '5407',
      barcode: '8907001100556',
      unit: 'pcs',
      category: 'Ethnic Wear',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cl6',
      name: 'Ankle Socks Pair',
      aliases: ['socks', 'ankle socks', 'moje'],
      buyingPrice: 40.0,
      sellingPrice: 75.0,
      stock: 60,
      lowStockThreshold: 12,
      gstRate: 12,
      hsnCode: '6115',
      barcode: '8907001100662',
      unit: 'pair',
      category: 'Accessories',
      lastUpdated: NOW_ISO
    }
  ],

  'Electronics & Mobile': [
    {
      id: 'prod_el1',
      name: 'Type-C Fast Charging Cable',
      aliases: ['charging cable', 'type c cable', 'usb cable', 'cable'],
      buyingPrice: 85.0,
      sellingPrice: 180.0,
      stock: 45,
      lowStockThreshold: 8,
      gstRate: 18,
      hsnCode: '8544',
      barcode: '8908002100115',
      unit: 'pcs',
      category: 'Mobile Accessories',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_el2',
      name: '20W Fast USB Charger Adapter',
      aliases: ['charger', 'adapter', 'fast charger', 'mobile charger'],
      buyingPrice: 280.0,
      sellingPrice: 499.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '8504',
      barcode: '8908002100221',
      unit: 'pcs',
      category: 'Chargers',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_el3',
      name: '9D Tempered Glass Screen Guard',
      aliases: ['tempered glass', 'screen guard', 'glass'],
      buyingPrice: 25.0,
      sellingPrice: 100.0,
      stock: 75,
      lowStockThreshold: 15,
      gstRate: 18,
      hsnCode: '7007',
      barcode: '8908002100337',
      unit: 'pcs',
      category: 'Protection',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_el4',
      name: 'Bluetooth Audio Neckband',
      aliases: ['neckband', 'bluetooth earphone', 'earphone'],
      buyingPrice: 480.0,
      sellingPrice: 799.0,
      stock: 18,
      lowStockThreshold: 4,
      gstRate: 18,
      hsnCode: '8518',
      barcode: '8908002100443',
      unit: 'pcs',
      category: 'Audio',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_el5',
      name: '10000mAh Power Bank',
      aliases: ['power bank', 'powerbank', 'battery bank'],
      buyingPrice: 680.0,
      sellingPrice: 999.0,
      stock: 14,
      lowStockThreshold: 3,
      gstRate: 18,
      hsnCode: '8507',
      barcode: '8908002100559',
      unit: 'pcs',
      category: 'Power',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_el6',
      name: '9W LED Bulb Cool White',
      aliases: ['led bulb', 'bulb', '9w bulb'],
      buyingPrice: 60.0,
      sellingPrice: 95.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 12,
      hsnCode: '9405',
      barcode: '8908002100665',
      unit: 'pcs',
      category: 'Lighting',
      lastUpdated: NOW_ISO
    }
  ],

  'Stationery & Books': [
    {
      id: 'prod_st1',
      name: 'Classmate Long Notebook 172p',
      aliases: ['notebook', 'classmate notebook', 'copy', 'register'],
      buyingPrice: 36.0,
      sellingPrice: 55.0,
      stock: 70,
      lowStockThreshold: 12,
      gstRate: 12,
      hsnCode: '4820',
      barcode: '8902519001012',
      unit: 'pcs',
      category: 'Notebooks',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_st2',
      name: 'Reynolds Blue Ball Pen',
      aliases: ['pen', 'ball pen', 'reynolds pen', 'blue pen'],
      buyingPrice: 6.5,
      sellingPrice: 10.0,
      stock: 120,
      lowStockThreshold: 20,
      gstRate: 18,
      hsnCode: '9608',
      barcode: '8901872100105',
      unit: 'pcs',
      category: 'Writing',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_st3',
      name: 'A4 Copier Paper 500 Sheets',
      aliases: ['a4 paper', 'copier paper', 'paper ream', 'xerox paper'],
      buyingPrice: 215.0,
      sellingPrice: 280.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: '4802',
      barcode: '8902519002026',
      unit: 'pkt',
      category: 'Paper',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_st4',
      name: 'NCERT Reference Textbook',
      aliases: ['textbook', 'ncert book', 'book'],
      buyingPrice: 75.0,
      sellingPrice: 95.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 0,
      hsnCode: '4901',
      barcode: '8902519003030',
      unit: 'pcs',
      category: 'Books',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_st5',
      name: 'Camlin Geometry Box',
      aliases: ['geometry box', 'compass box', 'camlin box'],
      buyingPrice: 78.0,
      sellingPrice: 115.0,
      stock: 22,
      lowStockThreshold: 4,
      gstRate: 12,
      hsnCode: '9017',
      barcode: '8901425001124',
      unit: 'box',
      category: 'School Supplies',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_st6',
      name: 'Permanent Marker Pen',
      aliases: ['marker', 'marker pen', 'permanent marker'],
      buyingPrice: 18.0,
      sellingPrice: 30.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 18,
      hsnCode: '9608',
      barcode: '8901425002213',
      unit: 'pcs',
      category: 'Office',
      lastUpdated: NOW_ISO
    }
  ],

  'Bakery & Dairy': [
    {
      id: 'prod_bk1',
      name: 'Fresh White Bread 400g',
      aliases: ['bread', 'white bread', 'pav bread'],
      buyingPrice: 32.0,
      sellingPrice: 40.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 0,
      hsnCode: '1905',
      barcode: '8906001100110',
      unit: 'pkt',
      category: 'Breads',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_bk2',
      name: 'Amul Taaza Milk 500ml',
      aliases: ['amul milk', 'milk', 'taaza milk', 'doodh'],
      buyingPrice: 25.0,
      sellingPrice: 28.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 0,
      hsnCode: '0401',
      barcode: '8901262010016',
      unit: 'pkt',
      category: 'Dairy',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_bk3',
      name: 'Amul Butter 100g',
      aliases: ['butter', 'amul butter', 'makkhan'],
      buyingPrice: 49.0,
      sellingPrice: 58.0,
      stock: 24,
      lowStockThreshold: 5,
      gstRate: 12,
      hsnCode: '0405',
      barcode: '8901262020022',
      unit: 'pkt',
      category: 'Dairy',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_bk4',
      name: 'Fresh Paneer 200g',
      aliases: ['paneer', 'fresh paneer', 'cottage cheese'],
      buyingPrice: 68.0,
      sellingPrice: 90.0,
      stock: 20,
      lowStockThreshold: 4,
      gstRate: 5,
      hsnCode: '0406',
      barcode: '8901262030038',
      unit: 'pkt',
      category: 'Dairy',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_bk5',
      name: 'Chocolate Truffle Pastry',
      aliases: ['pastry', 'chocolate pastry', 'truffle pastry'],
      buyingPrice: 45.0,
      sellingPrice: 75.0,
      stock: 18,
      lowStockThreshold: 4,
      gstRate: 18,
      hsnCode: '1905',
      barcode: '8906001100554',
      unit: 'pcs',
      category: 'Cakes & Pastries',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_bk6',
      name: 'Jeera Khari Packet',
      aliases: ['khari', 'jeera khari', 'rusk'],
      buyingPrice: 38.0,
      sellingPrice: 55.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 5,
      hsnCode: '1905',
      barcode: '8906001100660',
      unit: 'pkt',
      category: 'Tea-Time Bakery',
      lastUpdated: NOW_ISO
    }
  ],

  'Salon & Beauty': [
    {
      id: 'prod_sl1',
      name: 'Classic Haircut Service',
      aliases: ['haircut', 'hair cut', 'baal cutting'],
      buyingPrice: 40.0,
      sellingPrice: 150.0,
      stock: 99,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '9997',
      unit: 'service',
      category: 'Grooming Services',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_sl2',
      name: 'Beard Trim & Styling',
      aliases: ['beard', 'beard trim', 'shave', 'dadhi'],
      buyingPrice: 20.0,
      sellingPrice: 80.0,
      stock: 99,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '9997',
      unit: 'service',
      category: 'Grooming Services',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_sl3',
      name: 'Facial Cleanup Treatment',
      aliases: ['facial', 'cleanup', 'glow facial'],
      buyingPrice: 140.0,
      sellingPrice: 450.0,
      stock: 99,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '9997',
      unit: 'service',
      category: 'Skin Care',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_sl4',
      name: 'Anti-Dandruff Shampoo 180ml',
      aliases: ['shampoo', 'hair shampoo', 'anti dandruff'],
      buyingPrice: 135.0,
      sellingPrice: 185.0,
      stock: 24,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '3305',
      barcode: '8901030701129',
      unit: 'btl',
      category: 'Hair Products',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_sl5',
      name: 'Argan Hair Serum 50ml',
      aliases: ['hair serum', 'serum', 'argan serum'],
      buyingPrice: 160.0,
      sellingPrice: 240.0,
      stock: 18,
      lowStockThreshold: 4,
      gstRate: 18,
      hsnCode: '3305',
      barcode: '8901030702218',
      unit: 'btl',
      category: 'Hair Products',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_sl6',
      name: 'Herbal Face Wash 100ml',
      aliases: ['face wash', 'facewash', 'cleanser'],
      buyingPrice: 95.0,
      sellingPrice: 145.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 18,
      hsnCode: '3304',
      barcode: '8901030703314',
      unit: 'pcs',
      category: 'Beauty Retail',
      lastUpdated: NOW_ISO
    }
  ],

  'Cafe & Restaurant': [
    {
      id: 'prod_cf1',
      name: 'Masala Chai Cup',
      aliases: ['chai', 'masala chai', 'tea cup', 'cutting chai'],
      buyingPrice: 7.0,
      sellingPrice: 20.0,
      stock: 100,
      lowStockThreshold: 10,
      gstRate: 5,
      hsnCode: '9963',
      unit: 'cup',
      category: 'Hot Beverages',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cf2',
      name: 'Cold Coffee With Ice Cream',
      aliases: ['cold coffee', 'coffee', 'iced coffee'],
      buyingPrice: 32.0,
      sellingPrice: 80.0,
      stock: 60,
      lowStockThreshold: 8,
      gstRate: 5,
      hsnCode: '9963',
      unit: 'glass',
      category: 'Cold Beverages',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cf3',
      name: 'Grilled Cheese Sandwich',
      aliases: ['sandwich', 'cheese sandwich', 'grilled sandwich'],
      buyingPrice: 35.0,
      sellingPrice: 90.0,
      stock: 40,
      lowStockThreshold: 6,
      gstRate: 5,
      hsnCode: '9963',
      unit: 'plate',
      category: 'Snacks',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cf4',
      name: 'Punjabi Samosa Plate (2 pcs)',
      aliases: ['samosa', 'samosa plate'],
      buyingPrice: 12.0,
      sellingPrice: 30.0,
      stock: 80,
      lowStockThreshold: 10,
      gstRate: 5,
      hsnCode: '9963',
      unit: 'plate',
      category: 'Snacks',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cf5',
      name: 'Masala Dosa',
      aliases: ['dosa', 'masala dosa'],
      buyingPrice: 38.0,
      sellingPrice: 95.0,
      stock: 50,
      lowStockThreshold: 8,
      gstRate: 5,
      hsnCode: '9963',
      unit: 'plate',
      category: 'Main Course',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_cf6',
      name: 'Aerated Soft Drink 250ml',
      aliases: ['cold drink', 'soft drink', 'coke', 'pepsi', 'soda'],
      buyingPrice: 16.0,
      sellingPrice: 25.0,
      stock: 48,
      lowStockThreshold: 10,
      gstRate: 28,
      hsnCode: '2202',
      barcode: '8901764012014',
      unit: 'btl',
      category: 'Bottled Drinks',
      lastUpdated: NOW_ISO
    }
  ],

  'General & Other': [
    {
      id: 'prod_gn1',
      name: 'Mineral Water Bottle 1L',
      aliases: ['water bottle', 'mineral water', 'bisleri', 'water'],
      buyingPrice: 12.0,
      sellingPrice: 20.0,
      stock: 60,
      lowStockThreshold: 10,
      gstRate: 18,
      hsnCode: '2201',
      barcode: '8906009080112',
      unit: 'btl',
      category: 'Beverages',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_gn2',
      name: 'Bath Soap Value Pack',
      aliases: ['bath soap', 'soap', 'sabun'],
      buyingPrice: 28.0,
      sellingPrice: 38.0,
      stock: 40,
      lowStockThreshold: 8,
      gstRate: 18,
      hsnCode: '3401',
      barcode: '8901030612012',
      unit: 'pcs',
      category: 'Personal Care',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_gn3',
      name: 'Notebook Spiral 180p',
      aliases: ['notebook', 'diary', 'spiral book'],
      buyingPrice: 40.0,
      sellingPrice: 60.0,
      stock: 35,
      lowStockThreshold: 6,
      gstRate: 12,
      hsnCode: '4820',
      barcode: '8902519005553',
      unit: 'pcs',
      category: 'Stationery',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_gn4',
      name: 'Premium Tea Powder 250g',
      aliases: ['tea', 'chai patti', 'tea powder'],
      buyingPrice: 95.0,
      sellingPrice: 125.0,
      stock: 25,
      lowStockThreshold: 5,
      gstRate: 5,
      hsnCode: '0902',
      barcode: '8901030712019',
      unit: 'pkt',
      category: 'Essentials',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_gn5',
      name: 'Tata Salt 1kg',
      aliases: ['salt', 'tata salt', 'namak'],
      buyingPrice: 22.0,
      sellingPrice: 28.0,
      stock: 30,
      lowStockThreshold: 6,
      gstRate: 0,
      hsnCode: '2501',
      barcode: '8904043901015',
      unit: 'kg',
      category: 'Essentials',
      lastUpdated: NOW_ISO
    },
    {
      id: 'prod_gn6',
      name: 'Cold Drink 500ml Bottle',
      aliases: ['cold drink', 'soft drink', 'soda'],
      buyingPrice: 30.0,
      sellingPrice: 40.0,
      stock: 36,
      lowStockThreshold: 8,
      gstRate: 28,
      hsnCode: '2202',
      barcode: '8901764015015',
      unit: 'btl',
      category: 'Aerated Drinks',
      lastUpdated: NOW_ISO
    }
  ]
};

export function getStarterCatalogForCategory(category: ShopCategory): Product[] {
  const list = CATEGORY_CATALOGS[category] || CATEGORY_CATALOGS['General & Other'];
  const stamp = new Date().toISOString();
  return list.map(item => ({
    ...item,
    aliases: [...item.aliases],
    lastUpdated: stamp
  }));
}

export interface CategoryUiExamples {
  shopPlaceholder: string;
  voiceHint: string;
  billingPlaceholder: string;
  billingChips: string[];
  stockPlaceholder: string;
  stockChips: string[];
  bulkStockSample: string;
  sampleVendorName: string;
  sampleInvoiceFile: string;
  billUploadCsvSample: string;
  billUploadCsvPlaceholder: string;
  gstSearchPlaceholder: string;
  terminalCashItems: { name: string; qty: number; unitPrice: number; gstRate: number }[];
  terminalCashCommand: string;
  terminalUdhaarItems: { name: string; qty: number; unitPrice: number; gstRate: number }[];
  terminalUdhaarCommand: string;
}

const CATEGORY_EXTRA_UI: Record<ShopCategory, {
  shopPlaceholder: string;
  billingChips?: string[];
  stockChips?: string[];
  bulkStockSample: string;
  sampleVendorName: string;
  sampleInvoiceFile: string;
  gstSearchPlaceholder: string;
  udhaarItemName: string;
  udhaarItemPrice: number;
  udhaarItemGst: number;
  udhaarVoiceCmd: string;
}> = {
  'Kirana & Grocery': {
    shopPlaceholder: 'e.g. Sharma Kirana & General Store',
    billingChips: [
      '2 balaji masala wafers',
      '1 amul milk',
      'paav kilo cheeni',
      '250 gram dal',
      'Balaji Tomato Twist rupees 10 quantity 2',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 10 Balaji masala wafers for 100 rupees',
      'Added 20 Parle-G for 80 rupees',
      'Bought 15 Balaji masala wafers',
      'Removed 3 Amul milk',
      'Damaged 2 Maggi',
      'Bought 20 Kurkure Masala Munch for 160 rupees'
    ],
    bulkStockSample: 'Bought 10 Balaji Masala Wafers for 80 rupees\nAdded 20 Parle-G Gold Biscuit for 80 rupees\nDamaged 2 Maggi',
    sampleVendorName: 'Patel Wholesale Agency',
    sampleInvoiceFile: 'Patel_Wholesale_Invoice_Dec.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Parle-G, Rice, Atta, Cold Drink)...',
    udhaarItemName: 'Basmati Rice Bag (25kg)',
    udhaarItemPrice: 1350,
    udhaarItemGst: 5,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Rice Bag Udhaar"'
  },
  'Pharmacy & Medical': {
    shopPlaceholder: 'e.g. MedPlus Care Pharmacy',
    billingChips: [
      '2 Paracetamol 650mg',
      '1 Cough Syrup 100ml',
      '3 Electral ORS Powder',
      '1 Dettol Antiseptic',
      'Azithromycin 500mg quantity 2',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 20 Paracetamol 650mg for 360 rupees',
      'Added 15 Cough Syrup 100ml for 870 rupees',
      'Bought 30 Electral ORS Powder for 450 rupees',
      'Removed 2 Dettol Antiseptic',
      'Damaged 1 Digital Thermometer'
    ],
    bulkStockSample: 'Bought 20 Paracetamol 650mg for 360 rupees\nBought 10 Cough Syrup 100ml for 580 rupees\nDamaged 1 Digital Thermometer',
    sampleVendorName: 'Apollo Pharma Distributors',
    sampleInvoiceFile: 'Apollo_Pharma_Supply_Invoice.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Paracetamol, Syrup, ORS, Bandage)...',
    udhaarItemName: 'BP Monitor / Medicine Kit',
    udhaarItemPrice: 1450,
    udhaarItemGst: 12,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Medicine Kit Udhaar"'
  },
  'Hardware & Electrical': {
    shopPlaceholder: 'e.g. Patel Hardware & Electricals',
    billingChips: [
      '4 9W LED Bulb',
      '2 Modular 6A Switch',
      '1 Asian Paints Primer 1L',
      '3 PVC Pipe 1 inch',
      'Copper Wire Coil quantity 1',
      'Suresh contractor ko udhaar'
    ],
    stockChips: [
      'Bought 25 9W LED Bulb for 1625 rupees',
      'Added 10 Portland Cement Bag 50kg for 3200 rupees',
      'Bought 15 Modular 6A Switch for 675 rupees',
      'Removed 2 PVC Pipe 1 inch',
      'Damaged 1 9W LED Bulb'
    ],
    bulkStockSample: 'Bought 20 9W LED Bulb for 1300 rupees\nBought 10 Portland Cement Bag 50kg for 3200 rupees\nDamaged 1 9W LED Bulb',
    sampleVendorName: 'Havells & Asian Trade Depot',
    sampleInvoiceFile: 'Hardware_Electrical_Invoice.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. LED Bulb, Cement, PVC Pipe, Paint)...',
    udhaarItemName: 'Copper Wire Coil 90m',
    udhaarItemPrice: 1450,
    udhaarItemGst: 18,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Wire Coil Udhaar"'
  },
  'Clothing & Apparel': {
    shopPlaceholder: 'e.g. Vogue Trends Garments',
    billingChips: [
      '2 Cotton Formal Shirt',
      '1 Denim Jeans Pant',
      '2 Round Neck T-Shirt',
      '1 Printed Cotton Kurti',
      'Ankle Socks Pair quantity 3',
      'Priya ji ko udhaar'
    ],
    stockChips: [
      'Bought 15 Cotton Formal Shirt for 6300 rupees',
      'Added 20 Round Neck T-Shirt for 3800 rupees',
      'Bought 10 Denim Jeans Pant for 7800 rupees',
      'Removed 2 Ankle Socks Pair',
      'Damaged 1 Printed Cotton Kurti'
    ],
    bulkStockSample: 'Bought 10 Cotton Formal Shirt for 4200 rupees\nBought 15 Round Neck T-Shirt for 2850 rupees\nDamaged 1 Ankle Socks Pair',
    sampleVendorName: 'Surat Textile & Apparel Hub',
    sampleInvoiceFile: 'Textile_Apparel_Challan.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Cotton Shirt, Jeans, Saree, Kurti)...',
    udhaarItemName: 'Banarasi Silk Saree',
    udhaarItemPrice: 1950,
    udhaarItemGst: 5,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Silk Saree Udhaar"'
  },
  'Electronics & Mobile': {
    shopPlaceholder: 'e.g. TechZone Mobile & Electronics',
    billingChips: [
      '2 Type-C Fast Charging Cable',
      '1 20W Fast USB Charger Adapter',
      '1 Tempered Glass Guard',
      '1 Wired Earphone With Mic',
      '64GB USB Pendrive quantity 2',
      'Karan bhai ko udhaar'
    ],
    stockChips: [
      'Bought 20 Type-C Fast Charging Cable for 1700 rupees',
      'Added 15 20W Fast USB Charger Adapter for 4200 rupees',
      'Bought 30 Tempered Glass Guard for 900 rupees',
      'Removed 2 Wired Earphone With Mic',
      'Damaged 2 Tempered Glass Guard'
    ],
    bulkStockSample: 'Bought 20 Type-C Fast Charging Cable for 1700 rupees\nBought 10 20W Fast USB Charger Adapter for 2800 rupees\nDamaged 2 Tempered Glass Guard',
    sampleVendorName: 'Shree Ganesh Telecom Distributors',
    sampleInvoiceFile: 'Mobile_Accessories_Bill.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Charger, Power Bank, Earphone, Cable)...',
    udhaarItemName: '10000mAh Power Bank',
    udhaarItemPrice: 1299,
    udhaarItemGst: 18,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Power Bank Udhaar"'
  },
  'Stationery & Books': {
    shopPlaceholder: 'e.g. Saraswati Books & Stationery',
    billingChips: [
      '4 Classmate Notebook 172p',
      '5 Blue Gel Pen',
      '2 Geometry Box Set',
      '1 A4 Copier Paper 500 Sheets',
      'NCERT Textbook Class 10 quantity 2',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 40 Classmate Notebook 172p for 1520 rupees',
      'Added 50 Blue Gel Pen for 350 rupees',
      'Bought 15 A4 Copier Paper 500 Sheets for 2775 rupees',
      'Removed 3 Fevicol Glue Bottle 100g',
      'Damaged 1 Geometry Box Set'
    ],
    bulkStockSample: 'Bought 40 Classmate Notebook 172p for 1520 rupees\nBought 50 Blue Gel Pen for 350 rupees\nDamaged 1 Classmate Notebook 172p',
    sampleVendorName: 'Navneet & Classic Distributors',
    sampleInvoiceFile: 'Stationery_Wholesale_Bill.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Notebook, Gel Pen, A4 Paper, NCERT Book)...',
    udhaarItemName: 'School Stationery Bundle',
    udhaarItemPrice: 680,
    udhaarItemGst: 12,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Stationery Bundle Udhaar"'
  },
  'Bakery & Dairy': {
    shopPlaceholder: 'e.g. Annapurna Bakery & Dairy',
    billingChips: [
      '2 Fresh Milk 500ml',
      '1 Fresh Paneer 200g',
      '250 gram Fresh Paneer',
      '1 Whole Wheat Bread Loaf',
      'Amul Salted Butter 100g quantity 2',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 30 Fresh Milk 500ml for 750 rupees',
      'Added 15 Fresh Paneer 200g for 1020 rupees',
      'Bought 20 Crispy Khari Biscuit 200g for 640 rupees',
      'Removed 2 Whole Wheat Bread Loaf',
      'Damaged 1 Chocolate Truffle Pastry'
    ],
    bulkStockSample: 'Bought 30 Fresh Milk 500ml for 750 rupees\nBought 20 Whole Wheat Bread Loaf for 680 rupees\nDamaged 1 Chocolate Truffle Pastry',
    sampleVendorName: 'Amul & Local Dairy Depot',
    sampleInvoiceFile: 'Dairy_Bakery_Morning_Bill.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Fresh Milk, Paneer, Butter, Pastry)...',
    udhaarItemName: 'Celebration Cake (1kg)',
    udhaarItemPrice: 650,
    udhaarItemGst: 18,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Cake Udhaar"'
  },
  'Salon & Beauty': {
    shopPlaceholder: 'e.g. Glow & Grace Salon Studio',
    billingChips: [
      '1 Classic Haircut Service',
      '1 Herbal Face Wash 100ml',
      '1 Anti-Dandruff Shampoo 180ml',
      '1 Hair Serum 100ml',
      'Clean-Up & Facial Service quantity 1',
      'Meera ji ko udhaar'
    ],
    stockChips: [
      'Bought 15 Anti-Dandruff Shampoo 180ml for 1950 rupees',
      'Added 12 Hair Serum 100ml for 2100 rupees',
      'Bought 20 Herbal Face Wash 100ml for 1900 rupees',
      'Removed 2 Matte Lipstick Shade',
      'Damaged 1 Hair Serum 100ml'
    ],
    bulkStockSample: 'Bought 15 Anti-Dandruff Shampoo 180ml for 1950 rupees\nBought 10 Hair Serum 100ml for 1750 rupees\nDamaged 1 Herbal Face Wash 100ml',
    sampleVendorName: 'Loreal & Salon Supply House',
    sampleInvoiceFile: 'Salon_Cosmetics_Supply.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Shampoo, Hair Serum, Facial, Face Wash)...',
    udhaarItemName: 'Keratin Spa & Serum Kit',
    udhaarItemPrice: 1200,
    udhaarItemGst: 18,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Salon Package Udhaar"'
  },
  'Cafe & Restaurant': {
    shopPlaceholder: 'e.g. Chai Sutta & Tiffin Cafe',
    billingChips: [
      '2 Masala Chai Cup',
      '2 Crispy Samosa Plate',
      '1 Cold Coffee Glass',
      '1 Masala Dosa',
      'Veg Grilled Sandwich quantity 2',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 40 Aerated Soft Drink 250ml for 640 rupees',
      'Added 30 Veg Grilled Sandwich for 1050 rupees',
      'Bought 50 Masala Chai Cup for 300 rupees',
      'Removed 5 Crispy Samosa Plate',
      'Damaged 2 Cold Coffee Glass'
    ],
    bulkStockSample: 'Bought 24 Aerated Soft Drink 250ml for 384 rupees\nBought 20 Crispy Samosa Plate for 280 rupees\nDamaged 1 Cold Coffee Glass',
    sampleVendorName: 'Metro HoReCa Supplies',
    sampleInvoiceFile: 'Cafe_Kitchen_Supplies.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Masala Dosa, Chai, Cold Drink, Sandwich)...',
    udhaarItemName: 'Monthly Tiffin Pass (5 Meals)',
    udhaarItemPrice: 550,
    udhaarItemGst: 5,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Tiffin Pass Udhaar"'
  },
  'General & Other': {
    shopPlaceholder: 'e.g. Laxmi General Store',
    billingChips: [
      '2 Mineral Water Bottle 1L',
      '1 Bath Soap Value Pack',
      '1 Notebook Spiral 180p',
      '1 Tata Salt 1kg',
      'Premium Tea Powder 250g quantity 1',
      'Ramesh bhai ko udhaar'
    ],
    stockChips: [
      'Bought 30 Mineral Water Bottle 1L for 360 rupees',
      'Added 20 Bath Soap Value Pack for 560 rupees',
      'Bought 15 Notebook Spiral 180p for 600 rupees',
      'Removed 2 Tata Salt 1kg',
      'Damaged 1 Cold Drink 500ml Bottle'
    ],
    bulkStockSample: 'Bought 24 Mineral Water Bottle 1L for 288 rupees\nBought 20 Bath Soap Value Pack for 560 rupees\nDamaged 1 Mineral Water Bottle 1L',
    sampleVendorName: 'City Trade Distributors',
    sampleInvoiceFile: 'General_Store_Invoice.csv',
    gstSearchPlaceholder: 'Check GST rate online (e.g. Mineral Water, Soap, Notebook, Tea)...',
    udhaarItemName: 'Monthly Home Essentials Pack',
    udhaarItemPrice: 890,
    udhaarItemGst: 12,
    udhaarVoiceCmd: '"Ramesh Bhai ko 1 Essentials Pack Udhaar"'
  }
};

export function getCategoryExamples(category: ShopCategory): CategoryUiExamples {
  const list = CATEGORY_CATALOGS[category] || CATEGORY_CATALOGS['General & Other'];
  const extra = CATEGORY_EXTRA_UI[category] || CATEGORY_EXTRA_UI['General & Other'];
  const first = list[0];
  const second = list[1] || list[0];
  const third = list[2] || list[0];

  const billingChips = extra.billingChips || [
    `2 ${first.name}`,
    `1 ${second.name}`,
    `1 ${third.name}`,
    'Ramesh bhai ko udhaar'
  ];
  const stockChips = extra.stockChips || [
    `Bought 10 ${first.name} for ${Math.round(first.buyingPrice * 10)} rupees`,
    `Added 15 ${second.name}`,
    `Removed 2 ${third.name}`,
    `Damaged 1 ${first.name}`
  ];

  const csvSample = [
    `${first.name}, 10, ${first.buyingPrice}, ${Math.round(first.buyingPrice * 10)}`,
    `${second.name}, 15, ${second.buyingPrice}, ${Math.round(second.buyingPrice * 15)}`,
    `${third.name}, 20, ${third.buyingPrice}, ${Math.round(third.buyingPrice * 20)}`
  ].join('\n');

  return {
    shopPlaceholder: extra.shopPlaceholder,
    voiceHint: `Try saying: "${billingChips[0]}" or "${billingChips[1]}"`,
    billingPlaceholder: `Voice, item ("${billingChips[0]}"), or scan barcode...`,
    billingChips,
    stockPlaceholder: `Speak or type: "${stockChips[0]}"`,
    stockChips,
    bulkStockSample: extra.bulkStockSample,
    sampleVendorName: extra.sampleVendorName,
    sampleInvoiceFile: extra.sampleInvoiceFile,
    billUploadCsvSample: csvSample,
    billUploadCsvPlaceholder: csvSample.split('\n').slice(0, 2).join('\n'),
    gstSearchPlaceholder: extra.gstSearchPlaceholder,
    terminalCashItems: [
      { name: first.name, qty: 2, unitPrice: first.sellingPrice, gstRate: first.gstRate ?? 12 },
      { name: second.name, qty: 1, unitPrice: second.sellingPrice, gstRate: second.gstRate ?? 5 }
    ],
    terminalCashCommand: `"2 ${first.name}, 1 ${second.name}"`,
    terminalUdhaarItems: [
      {
        name: extra.udhaarItemName,
        qty: 1,
        unitPrice: extra.udhaarItemPrice,
        gstRate: extra.udhaarItemGst
      }
    ],
    terminalUdhaarCommand: extra.udhaarVoiceCmd
  };
}

export function getCategoryDemoChips(category: ShopCategory): { billing: string[]; stock: string[] } {
  const examples = getCategoryExamples(category);
  return {
    billing: examples.billingChips,
    stock: examples.stockChips
  };
}

function daysAgoIso(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function getStarterBillsAndLeakageForCategory(category: ShopCategory): {
  bills: Bill[];
  stockLeakage: StockLeakageRecord[];
} {
  const items = getStarterCatalogForCategory(category);
  const p1 = items[0];
  const p2 = items[1] || items[0];
  const p3 = items[2] || items[0];
  const p4 = items[3] || items[1] || items[0];

  const makeLine = (p: Product, qty: number) => ({
    productId: p.id,
    name: p.name,
    qty,
    sellingPrice: p.sellingPrice,
    buyingPriceSnapshot: p.buyingPrice,
    gstRate: p.gstRate,
    subtotal: Math.round(p.sellingPrice * qty * 100) / 100
  });

  const makeBill = (
    id: string,
    daysAgo: number,
    hour: number,
    minute: number,
    paymentMode: 'Cash' | 'UPI',
    lineSpecs: [Product, number][]
  ): Bill => {
    const billItems = lineSpecs.map(([prod, qty]) => makeLine(prod, qty));
    const totalAmount = Math.round(billItems.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
    const totalCost = Math.round(billItems.reduce((s, i) => s + i.buyingPriceSnapshot * i.qty, 0) * 100) / 100;
    return {
      id,
      createdAt: daysAgoIso(daysAgo, hour, minute),
      paymentMode,
      items: billItems,
      totalAmount,
      totalCost,
      totalProfit: Math.round((totalAmount - totalCost) * 100) / 100
    };
  };

  const bills: Bill[] = [
    makeBill('INV-2026-0008', 0, 14, 15, 'Cash', [[p2, 1]]),
    makeBill('INV-2026-0007', 0, 12, 30, 'Cash', [[p3, 1]]),
    makeBill('INV-2026-0006', 0, 10, 10, 'Cash', [[p1, 2]]),
    makeBill('INV-2026-0005', 3, 9, 30, 'Cash', [[p4, 1], [p2, 2], [p3, 1]]),
    makeBill('INV-2026-0004', 8, 10, 15, 'UPI', [[p3, 2], [p1, 2]]),
    makeBill('INV-2026-0003', 15, 19, 10, 'Cash', [[p1, 3], [p4, 1]]),
    makeBill('INV-2026-0002', 35, 16, 45, 'UPI', [[p3, 1], [p2, 2]]),
    makeBill('INV-2026-0001', 45, 11, 20, 'Cash', [[p1, 2], [p4, 1], [p2, 1]])
  ];

  const stockLeakage: StockLeakageRecord[] = [
    {
      productId: p1.id,
      productName: p1.name,
      billedOutflowValue: Math.round(p1.sellingPrice * 4 * 100) / 100,
      unbildedReductionValue: Math.round(p1.sellingPrice * 1 * 100) / 100
    },
    {
      productId: p2.id,
      productName: p2.name,
      billedOutflowValue: Math.round(p2.sellingPrice * 2 * 100) / 100,
      unbildedReductionValue: 0
    }
  ];

  return { bills, stockLeakage };
}

export function isSeedDemoBills(bills: Bill[]): boolean {
  if (bills.length === 0) return true;
  return bills.every(b => /^INV-2026-000[1-8]$/.test(b.id));
}

/** Checks whether all catalog IDs belong to built-in starter seed catalogs (safe to auto-replace when switching category). */
export function isAllStarterCatalog(catalog: Product[]): boolean {
  if (catalog.length === 0) return true;
  const starterIds = new Set<string>();
  Object.values(CATEGORY_CATALOGS).forEach(items => {
    items.forEach(item => starterIds.add(item.id));
  });
  return catalog.every(p => starterIds.has(p.id));
}

/** Detects when a non-Kirana shop still has Kirana starter items (e.g. from legacy store.json or pre-migration seed). */
export function isKiranaStarterLeak(catalog: Product[], category: ShopCategory): boolean {
  if (category === 'Kirana & Grocery' || catalog.length === 0) return false;
  const kiranaIds = new Set(CATEGORY_CATALOGS['Kirana & Grocery'].map(p => p.id));
  const targetIds = new Set((CATEGORY_CATALOGS[category] || []).map(p => p.id));
  const hasKiranaSeed = catalog.some(p => kiranaIds.has(p.id));
  const hasTargetSeed = catalog.some(p => targetIds.has(p.id));
  return hasKiranaSeed && !hasTargetSeed;
}

function isKiranaSeedUdhaarEntry(entry: UdhaarEntry): boolean {
  const kiranaIds = new Set(CATEGORY_CATALOGS['Kirana & Grocery'].map(p => p.id));
  const bills = Array.isArray(entry.bills) ? entry.bills : [];
  const manualCharges = Array.isArray(entry.manualCharges) ? entry.manualCharges : [];
  if (bills.length === 0 || manualCharges.length > 0) return false;
  return bills.every(
    b => Array.isArray(b.items) && b.items.length > 0 && b.items.every(it => kiranaIds.has(it.productId))
  );
}

export function isKiranaUdhaarLeak(udhaar: UdhaarEntry[], category: ShopCategory): boolean {
  if (category === 'Kirana & Grocery' || !Array.isArray(udhaar) || udhaar.length === 0) return false;
  return udhaar.some(isKiranaSeedUdhaarEntry);
}

export function filterOutKiranaSeedUdhaar(udhaar: UdhaarEntry[], category: ShopCategory): UdhaarEntry[] {
  if (category === 'Kirana & Grocery' || !Array.isArray(udhaar)) return udhaar || [];
  return udhaar.filter(entry => !isKiranaSeedUdhaarEntry(entry));
}
