# VaniVyapar (वाणी व्यापार) 🎙️🛒
> **Production-Ready, Mobile-First, Voice-First Retail Billing & Smart Inventory System**  
> Designed for all Indian micro-merchants (kirana, grocery, pharmacy, apparel, electronics, stationery, hardware, salons).

---

## 🚀 Key Highlights & Architectural Features

1. **Wispr Flow Center-Stage Voice Orb**:
   - Glowing ember (#FF6B2B) orb centered on dark obsidian (#0C0F17) command-center surface.
   - Pulsing concentric halo rings and live animated 7-band waveform audio visualizer (driven by Web Audio API `AudioContext` with organic synthetic fallback).
   - Floating transcript bubble displaying live dictation and status.
   - English (`en-IN`) and Hindi/Hinglish (`hi-IN`) voice support with instant `EN ⇄ हिं` toggle pill.

2. **One-Tap Demo Chips**:
   - Horizontally scrolling chips under the input on both the **Billing** and **Stock** tabs.
   - Allows judges, testers, and merchants to reproduce every complex voice scenario with **one tap**, no microphone required.

3. **Billing Counter (Tab 1)**:
   - **Fuzzy matching**: Typo-tolerant matching against catalog names and colloquial aliases (`"2 balaji masala wafers"`, `"just tomato twist 2"`, `"do maggi"`, `"1 amul milk"`).
   - **On-the-fly item creation**: Spoken price parsing (`"Balaji Tomato Twist rupees 10 quantity 2"`, `"1 USB cable rupees 60"`).
   - **Voice corrections**: Live modifications on active bill (`"change tomato twist to 3"`, `"remove maggi"`).
   - **Unknown item fallback card**: For `"3 Dairy Milk Silk"`, displays interactive card with inline price input, qty stepper, collapsible compact quick calculator (`C`, `⌫`, `÷`, `×`, `−`, `+`, `=`, `.`, `0-9`), and "Add to Bill & Save Item" button.
   - **Sticky Checkout Sheet**: Grand Total in Indian currency (`₹1,24,500.00` format) and 1-tap cloud checkout.

4. **Stock & Inventory (Tab 2)**:
   - **Weighted Average Cost Formula**:
     $$\text{New Avg Buying Price} = \frac{(\text{Old Stock} \times \text{Old Buy Price}) + \text{Total Batch Cost}}{\text{Old Stock} + \text{Added Qty}}$$
   - Exact banner output:
     `"Updated Balaji Masala Wafers: Stock +10 (Now 50) | Batch Cost: ₹10.00/unit | New Avg Buying Price: ₹8.40/unit."`
   - **Auto-scrolling Marquee Ticker**: Continuous ticker displaying example restock commands without screen clipping.
   - **Product Rows**: Only big `−` / `+` one-tap steppers around stock counts, buying/selling price tags, and `LOW` badge when stock $\le$ 5.
   - **Single Global Edit**: `Edit ⇄ Done` toggle in the header unlocks inline editing for all products with one "Save All Changes" confirmation.
   - **Bulk Purchase Entry**: Multi-line paste sheet with sequential parsing (items created on line 1 are recognized on line 2).

5. **Estimated P&L Analytics (Tab 3)**:
   - 2×2 KPI cards: Total Sales Revenue, Estimated COGS (weighted average buying price snapshot at sale time), Net Profit (color-coded green/red), and Profit Margin %.
   - Item-wise margin contribution table.
   - Transparent directional disclaimer banner.

6. **Cloud Bill Vault (Tab 4)**:
   - Year folder `2026` with all 12 monthly folders (Jan–Dec) displaying bill count and monthly sales.
   - Pre-seeded historical bills for October (3 bills, ₹120.00) and November (2 bills, ₹122.00).
   - Digital Thermal Receipt modal with:
     - WhatsApp 1-tap share link (`api.whatsapp.com`)
     - Download `.txt` monospace receipt
     - Download `.json` structured bill data
     - Print (web) with thermal receipt CSS stylesheet (`window.print()`)
     - Export Month for accounting (CSV spreadsheet)

---

## 🐳 Docker & Docker Compose Setup

### 1. Build and Run the Stack
```bash
docker compose up --build
```
Compose will:
- Read configuration from `.env` (`APP_PORT=8000`, `PORT=8000`)
- Multi-stage build the Vite React frontend and Express production server
- Start container on port `http://localhost:8000`
- Mount named volume `vanivyapar-data:/app/data` to persist store data across restarts

### 2. Live Updates with Compose Watch
```bash
docker compose up --watch
```
- Code changes in `./server` sync and restart automatically without rebuilding
- Changes to `package.json` trigger an image rebuild

### 3. Check Container Health
```bash
docker compose ps
docker compose exec web curl -f http://localhost:8000/api/health
```

### 4. Stop the Stack
```bash
docker compose down
```
*(Data survives in the `vanivyapar-data` volume. To reset data permanently, run `docker compose down -v`)*

---

## 💻 Local Development (Without Docker)

### Install dependencies
```bash
npm install
```

### Run automated parser & weighted average math tests
```bash
npm run test:parser
```

### Start backend API sync server (port 3001)
```bash
npm run server
```

### Start Vite development frontend (port 5173 with proxy to 3001)
```bash
npm run dev
```

### Build for production & preview
```bash
npm run build
npm start
```
Open `http://localhost:8000` or `http://localhost:3001`.
