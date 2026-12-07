export type DistrictPosition = [number, number];

const DISTRICT_POSITIONS: Record<string, DistrictPosition> = {
  ahmednagar: [19.0948, 74.748],
  ahilyanagar: [19.0948, 74.748],
  akola: [20.7059, 77.0219],
  amravati: [20.9374, 77.7796],
  aurangabad: [19.8762, 75.3433],
  "chhatrapati sambhajinagar": [19.8762, 75.3433],
  beed: [18.9891, 75.7601],
  bhandara: [21.1702, 79.6501],
  buldhana: [20.5292, 76.1842],
  chandrapur: [19.9615, 79.2961],
  dhule: [20.9042, 74.7749],
  gadchiroli: [20.1809, 80.0031],
  gondia: [21.4624, 80.2209],
  hingoli: [19.719, 77.1489],
  jalgaon: [21.0077, 75.5626],
  jalna: [19.8347, 75.8816],
  kolhapur: [16.705, 74.2433],
  latur: [18.4088, 76.5604],
  "mumbai city": [18.9388, 72.8354],
  "mumbai suburban": [19.1197, 72.8464],
  nagpur: [21.1458, 79.0882],
  nanded: [19.1383, 77.321],
  nandurbar: [21.3755, 74.2421],
  nashik: [19.9975, 73.7898],
  osmanabad: [18.1861, 76.0419],
  dharashiv: [18.1861, 76.0419],
  palghar: [19.6967, 72.7699],
  parbhani: [19.2608, 76.7748],
  pune: [18.5204, 73.8567],
  raigad: [18.5158, 73.1822],
  raigarh: [18.5158, 73.1822],
  ratnagiri: [16.9902, 73.312],
  sangli: [16.8524, 74.5815],
  satara: [17.6805, 74.0183],
  sindhudurg: [16.3492, 73.5594],
  solapur: [17.6599, 75.9064],
  thane: [19.2183, 72.9781],
  wardha: [20.7453, 78.6022],
  washim: [20.111, 77.133],
  yavatmal: [20.3888, 78.1204],
};

export function normalizeDistrictName(district?: string | null): string {
  return (district || "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function getDistrictPosition(district?: string | null): DistrictPosition | undefined {
  return DISTRICT_POSITIONS[normalizeDistrictName(district)];
}
