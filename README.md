# VaniVyapar — Zero-Setup Voice Billing for the Rush-Hour Counter

> **Bolo, Becho, Hisab Rakho** — Hands-free multilingual voice billing, catalogue-locked pricing guardrails, voice Udhaar khata, instant UPI QR & WhatsApp receipts, weighted-average stock management, and stock-leakage P&L alerts for local retailers.

Built for the **Scaler × Wispr Flow Hackathon ("India Runs on Voice")**.

---

## Quick Links

- **Live Deployed App:** [https://vani-vyapar.vercel.app](https://vani-vyapar.vercel.app)
- **GitHub Repository:** [https://github.com/UmangDesai25/VaniVyapar](https://github.com/UmangDesai25/VaniVyapar)
- **Demo Video (YouTube):** ([https://youtube.com/shorts/Kdv4XHI4Suo?si=oulB6eJjc00wu69B](
https://youtube.com/shorts/Kdv4XHI4Suo?si=oulB6eJjc00wu69B)
- 
---

## Why VaniVyapar?

Across India, over **63M+ MSMEs and neighborhood retail counters** (*kirana* stores, pharmacies, hardware shops, bakeries, and stationery counters) operate in fast-paced, hands-busy environments. During rush hours, shopkeepers cannot stop handling physical goods to type into POS menus or scan barcodes.

Unlike existing tools—**Vyapar** (built for desktop/CA accounting with heavy form entry), **Dukaan AI** (barcode and storefront-heavy upfront setup), and **HisaabNow** (rigid multi-step menu configuration)—**VaniVyapar requires zero catalog setup and zero barcode hardware**. Merchants speak naturally in English, Hindi, or Gujarati to bill customers, track Udhaar, restock inventory, and catch stock leakage in real time.

---

## Key Features & Retail Guardrails

### 1. Multilingual Voice Billing (`en-IN`, `hi-IN`, `gu-IN`)
- **3-Pill Language Switcher:** Instant toggle between **English (`en-IN`)**, **हिन्दी (`hi-IN`)**, and **ગુજરાતી (`gu-IN`)** right next to the microphone trigger.
- **Local Number & Fraction Normalization:** Parses Hindi and Gujarati number words (`ek/એક` = 1, `do/બે` = 2, `paanch/પાંચ` = 5, `das/દસ` = 10, `aadha/અડધો` = 0.5, `paav/પા` = 0.25, `dedh/દોઢ` = 1.5, `dhai/અઢી` = 2.5).
- **Units & Decimals:** Understands `kg`, `gram`, `dozen`, `packet`, `liter`, and `half` (e.g., *"aadha kilo chawal"* or *"2 packet Balaji wafers"*).
- **On-the-Fly SKU Creation:** Speaking an uncataloged item with price and quantity (e.g., *"Balaji tomato twist, ₹10, 2 quantity"*) simultaneously adds the product to inventory, generates shorthand aliases, and bills the customer.

### 2. Protect the Money (Financial Accuracy Guardrails)
- **Catalogue-Locked Pricing:** For existing catalog items, the selling price always pulls from the stored catalog (`sellingPrice`)—the shopkeeper speaks only the item name and quantity.
- **Big Confirm Cards + One-Tap Undo:** Every billed line item renders in a high-contrast confirmation card with an instant **Undo** button.
- **Lookalike Number Guardrail:** Automatically flags phonetically close number pairs (`15 vs 50`, `20 vs 12`, `13 vs 30`, `14 vs 40`, `16 vs 60`, `17 vs 70`, `18 vs 80`, `19 vs 90`) with an amber verification badge before checkout.
- **Price Anomaly Warning:** Flags new or restocked unit prices that deviate by >30% from stored catalog history.

### 3. Voice-Triggered Udhaar (Credit Khata)
- Includes a **Paid / Udhaar** toggle and **Customer Name** field directly on the billing screen.
- **Voice Command:** Saying *"Ramesh bhai ko udhaar"* or *"રમેશભાઈ ને ઉધાર"* automatically switches the active bill to `Udhaar` and assigns **Ramesh Bhai**.
- **Udhaar Khata Ledger:** Tracks outstanding balances per customer with one-tap **Mark Settled** reconciliation.

### 4. Instant UPI QR Code & Zero-API WhatsApp Share (`wa.me`)
- **Dynamic UPI QR Code:** Every finalized receipt renders a scannable UPI payment QR (`upi://pay?pa=...&am=...&cu=INR`) for the exact bill total.
- **Zero-API WhatsApp Sharing:** One-tap **Share on WhatsApp** opens a pre-filled `wa.me` itemized digital receipt—requiring zero paid WhatsApp Business API keys.

### 5. Voice Stock-In & Smart Stock-Leakage P&L
- **Weighted-Average Costing:** Speaking *"Bought 10 Balaji masala wafers for 100 rupees"* calculates the batch unit cost (`₹10.00/unit`), increments stock (`+10`), and recalculates the weighted-average buying price automatically:
  $$\text{New Avg Buying Price} = \frac{(\text{Existing Stock} \times \text{Old Buying Price}) + \text{Total Purchase Cost}}{\text{Existing Stock} + \text{Purchased Qty}}$$
- **Stock-vs-Billed Leakage Alert:** Compares manual unbilled stock reductions against recorded bill outflows and alerts the owner on the P&L screen (e.g., *"Stock fell ₹800 more than you billed"*).
- **Structured Exports:** Supports individual receipt downloads and full CSV/JSON archive exports.

---

## Architecture, Privacy & Wispr Flow Integration

- **Swappable Speech Adapter (`src/services/speechAdapter.ts`):** Decouples browser speech recognition (`en-IN`, `hi-IN`, `gu-IN`) from UI components, includes automatic browser capability detection (Chrome/Edge live voice vs. Firefox typed & quick-tap fallback), and displays an explicit privacy notice (*live audio is processed via the browser's speech engine; raw audio recordings are never stored*).
- **Zero Mandatory External API Keys:** Runs completely out-of-the-box with `localStorage` persistence, client-side UPI QR generation, and `wa.me` deep links.
- **Built with Wispr Flow:** Product requirements, multilingual test cases, code refactoring prompts, and technical documentation were authored hands-free using **Wispr Flow**.

---
