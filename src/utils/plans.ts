import { Check, Crown, Shield, Sparkles } from 'lucide-react';
import { PlanId } from '../types';

export interface PlanSpec {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPrice: number;
  yearlyPrice: number;
  cloudStorage: string;
  badge?: string;
  icon: typeof Shield;
  features: string[];
}

export const PLANS: PlanSpec[] = [
  {
    id: 'free',
    name: 'Starter Free',
    tagline: 'For solo kirana & micro-shops starting digital billing',
    monthlyPrice: 0,
    yearlyPrice: 0,
    cloudStorage: '100 MB Cloud Storage',
    icon: Shield,
    features: [
      '100 MB Cloud Backup for Bills & Catalog',
      'Voice & Quick POS Billing (EN + Hindi)',
      'Up to 100 Stock Items & Low-Stock Alerts',
      'Basic Customer & Vendor Udhaar Khata',
      'Cash in Hand & Bank Ledger + Thermal Receipts'
    ]
  },
  {
    id: 'pro',
    name: 'Vyapar Pro',
    tagline: 'Daily P&L charts, 23 languages & GST for growing shops',
    monthlyPrice: 49,
    yearlyPrice: 470,
    cloudStorage: '2 GB Cloud Storage',
    badge: 'Value Pick',
    icon: Sparkles,
    features: [
      '2 GB Cloud Storage (Multi-Year Invoice Vault)',
      'All 23 Indian Languages (Voice + Full UI)',
      'Unlimited Stock SKUs & Weighted Avg Costing',
      'GST & Non-GST Invoices + CSV/JSON Exports',
      'P&L Donut/Bar Charts & Assets-Liabilities Sheet'
    ]
  },
  {
    id: 'max',
    name: 'Dukaan Max',
    tagline: 'Complete automation, Digital Shop Card & Bill Scanner',
    monthlyPrice: 99,
    yearlyPrice: 950,
    cloudStorage: '25 GB Cloud Storage',
    badge: 'All Features',
    icon: Crown,
    features: [
      '25 GB Cloud Storage (High-Res Bills & Photos)',
      'Shareable Digital Shop Card (PNG + UPI QR)',
      'Vendor Bill Upload & Auto-Stock Extraction',
      'WhatsApp Udhaar Reminders + Instant Pay QR',
      'Up to 5 Staff Logins & Multi-Branch Sync'
    ]
  }
];

export function getPlanSpec(planId: PlanId): PlanSpec {
  return PLANS.find(p => p.id === planId) || PLANS[0];
}

export { Check };
