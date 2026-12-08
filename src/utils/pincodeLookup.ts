export interface PincodeMatch {
  pincode: string;
  city?: string;
}

// Local instant mapping of major Indian cities, commercial markets & localities
const LOCALITY_PINCODE_MAP: Array<{ keys: string[]; pincode: string; city: string }> = [
  { keys: ['navrangpura', 'c g road', 'cg road'], pincode: '380009', city: 'Ahmedabad' },
  { keys: ['satellite', 'prahlad nagar'], pincode: '380015', city: 'Ahmedabad' },
  { keys: ['maninagar'], pincode: '380008', city: 'Ahmedabad' },
  { keys: ['bopal'], pincode: '380058', city: 'Ahmedabad' },
  { keys: ['vastrapur'], pincode: '380015', city: 'Ahmedabad' },
  { keys: ['ahmedabad', 'amdavad'], pincode: '380001', city: 'Ahmedabad' },
  { keys: ['varachha'], pincode: '395006', city: 'Surat' },
  { keys: ['adajan'], pincode: '395009', city: 'Surat' },
  { keys: ['vesu'], pincode: '395007', city: 'Surat' },
  { keys: ['surat'], pincode: '395003', city: 'Surat' },
  { keys: ['alkapuri'], pincode: '390007', city: 'Vadodara' },
  { keys: ['vadodara', 'baroda'], pincode: '390001', city: 'Vadodara' },
  { keys: ['rajkot'], pincode: '360001', city: 'Rajkot' },
  { keys: ['gandhinagar'], pincode: '382010', city: 'Gandhinagar' },
  { keys: ['andheri west'], pincode: '400053', city: 'Mumbai' },
  { keys: ['andheri east'], pincode: '400069', city: 'Mumbai' },
  { keys: ['bandra'], pincode: '400050', city: 'Mumbai' },
  { keys: ['dadar'], pincode: '400014', city: 'Mumbai' },
  { keys: ['borivali'], pincode: '400092', city: 'Mumbai' },
  { keys: ['thane'], pincode: '400601', city: 'Thane' },
  { keys: ['mumbai'], pincode: '400001', city: 'Mumbai' },
  { keys: ['kothrud'], pincode: '411038', city: 'Pune' },
  { keys: ['hinjewadi'], pincode: '411057', city: 'Pune' },
  { keys: ['shivajinagar', 'pune'], pincode: '411005', city: 'Pune' },
  { keys: ['nagpur'], pincode: '440001', city: 'Nagpur' },
  { keys: ['nashik'], pincode: '422001', city: 'Nashik' },
  { keys: ['connaught place', 'cp'], pincode: '110001', city: 'New Delhi' },
  { keys: ['karol bagh'], pincode: '110005', city: 'New Delhi' },
  { keys: ['chandni chowk'], pincode: '110006', city: 'Delhi' },
  { keys: ['lajpat nagar'], pincode: '110024', city: 'New Delhi' },
  { keys: ['rohini'], pincode: '110085', city: 'Delhi' },
  { keys: ['dwarka'], pincode: '110075', city: 'New Delhi' },
  { keys: ['new delhi', 'delhi'], pincode: '110001', city: 'New Delhi' },
  { keys: ['noida'], pincode: '201301', city: 'Noida' },
  { keys: ['gurgaon', 'gurugram'], pincode: '122001', city: 'Gurugram' },
  { keys: ['indiranagar'], pincode: '560038', city: 'Bengaluru' },
  { keys: ['koramangala'], pincode: '560034', city: 'Bengaluru' },
  { keys: ['whitefield'], pincode: '560066', city: 'Bengaluru' },
  { keys: ['jayanagar'], pincode: '560011', city: 'Bengaluru' },
  { keys: ['bengaluru', 'bangalore'], pincode: '560001', city: 'Bengaluru' },
  { keys: ['banjara hills'], pincode: '500034', city: 'Hyderabad' },
  { keys: ['madhapur', 'hitech city'], pincode: '500081', city: 'Hyderabad' },
  { keys: ['hyderabad', 'secunderabad'], pincode: '500001', city: 'Hyderabad' },
  { keys: ['t nagar', 'adyar', 'anna nagar'], pincode: '600017', city: 'Chennai' },
  { keys: ['chennai'], pincode: '600001', city: 'Chennai' },
  { keys: ['salt lake'], pincode: '700091', city: 'Kolkata' },
  { keys: ['park street', 'kolkata'], pincode: '700016', city: 'Kolkata' },
  { keys: ['jaipur', 'malviya nagar'], pincode: '302001', city: 'Jaipur' },
  { keys: ['lucknow', 'gomti nagar'], pincode: '226001', city: 'Lucknow' },
  { keys: ['indore', 'vijay nagar'], pincode: '452001', city: 'Indore' },
  { keys: ['bhopal'], pincode: '462001', city: 'Bhopal' },
  { keys: ['patna'], pincode: '800001', city: 'Patna' },
  { keys: ['chandigarh'], pincode: '160001', city: 'Chandigarh' },
  { keys: ['kochi', 'ernakulam'], pincode: '682001', city: 'Kochi' }
];

export function inferPincodeFromAddress(address: string, cityHint?: string): PincodeMatch | null {
  const combined = `${address} ${cityHint || ''}`.trim();
  if (!combined) return null;

  // 1. Direct 6-digit Indian pincode present inside address (starts with 1-8)
  const pinMatch = combined.match(/\b([1-8]\d{5})\b/);
  if (pinMatch) {
    const pin = pinMatch[1];
    const cityMatch = LOCALITY_PINCODE_MAP.find(item => item.pincode === pin);
    return { pincode: pin, city: cityMatch?.city };
  }

  // 2. Match known locality / city keyword
  const lower = combined.toLowerCase();
  for (const entry of LOCALITY_PINCODE_MAP) {
    if (entry.keys.some(k => lower.includes(k))) {
      return { pincode: entry.pincode, city: entry.city };
    }
  }

  return null;
}

// Optional online India Post lookup by city/post-office name
export async function lookupPincodeOnline(query: string): Promise<PincodeMatch | null> {
  const clean = query.trim().split(/[,|\n]/).pop()?.trim() || query.trim();
  if (clean.length < 3 || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://api.postalpincode.in/postoffice/${encodeURIComponent(clean)}`, {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (first?.Status === 'Success' && Array.isArray(first.PostOffice) && first.PostOffice.length > 0) {
      const po = first.PostOffice[0];
      return {
        pincode: po.Pincode,
        city: po.District || po.Block || po.Name
      };
    }
  } catch {
    // Graceful fallback when offline
  }
  return null;
}
