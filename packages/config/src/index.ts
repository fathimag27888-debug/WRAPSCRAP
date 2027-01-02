export interface IndiaCity {
  code: string;
  name: string;
  state: string;
  defaultPincode: string;
}

/** Major cities across every Indian state and union territory. */
export const INDIA_CITIES: readonly IndiaCity[] = [
  // Andhra Pradesh
  { code: 'VISAKHAPATNAM', name: 'Visakhapatnam', state: 'Andhra Pradesh', defaultPincode: '530001' },
  { code: 'VIJAYAWADA', name: 'Vijayawada', state: 'Andhra Pradesh', defaultPincode: '520001' },
  { code: 'GUNTUR', name: 'Guntur', state: 'Andhra Pradesh', defaultPincode: '522001' },
  { code: 'NELLORE', name: 'Nellore', state: 'Andhra Pradesh', defaultPincode: '524001' },
  { code: 'KURNOOL', name: 'Kurnool', state: 'Andhra Pradesh', defaultPincode: '518001' },
  { code: 'TIRUPATI', name: 'Tirupati', state: 'Andhra Pradesh', defaultPincode: '517501' },
  { code: 'RAJAHMUNDRY', name: 'Rajahmundry', state: 'Andhra Pradesh', defaultPincode: '533101' },
  { code: 'KADAPA', name: 'Kadapa', state: 'Andhra Pradesh', defaultPincode: '516001' },
  { code: 'ANANTAPUR', name: 'Anantapur', state: 'Andhra Pradesh', defaultPincode: '515001' },
  { code: 'KAKINADA', name: 'Kakinada', state: 'Andhra Pradesh', defaultPincode: '533001' },
  // Arunachal Pradesh
  { code: 'ITANAGAR', name: 'Itanagar', state: 'Arunachal Pradesh', defaultPincode: '791111' },
  // Assam
  { code: 'GUWAHATI', name: 'Guwahati', state: 'Assam', defaultPincode: '781001' },
  { code: 'DISPUR', name: 'Dispur', state: 'Assam', defaultPincode: '781005' },
  { code: 'DIBRUGARH', name: 'Dibrugarh', state: 'Assam', defaultPincode: '786001' },
  { code: 'SILCHAR', name: 'Silchar', state: 'Assam', defaultPincode: '788001' },
  { code: 'JORHAT', name: 'Jorhat', state: 'Assam', defaultPincode: '785001' },
  { code: 'TEZPUR', name: 'Tezpur', state: 'Assam', defaultPincode: '784001' },
  // Bihar
  { code: 'PATNA', name: 'Patna', state: 'Bihar', defaultPincode: '800001' },
  { code: 'GAYA', name: 'Gaya', state: 'Bihar', defaultPincode: '823001' },
  { code: 'BHAGALPUR', name: 'Bhagalpur', state: 'Bihar', defaultPincode: '812001' },
  { code: 'MUZAFFARPUR', name: 'Muzaffarpur', state: 'Bihar', defaultPincode: '842001' },
  { code: 'DARBHANGA', name: 'Darbhanga', state: 'Bihar', defaultPincode: '846004' },
  // Chhattisgarh
  { code: 'RAIPUR', name: 'Raipur', state: 'Chhattisgarh', defaultPincode: '492001' },
  { code: 'BHILAI', name: 'Bhilai', state: 'Chhattisgarh', defaultPincode: '490001' },
  { code: 'BILASPUR', name: 'Bilaspur', state: 'Chhattisgarh', defaultPincode: '495001' },
  { code: 'KORBA', name: 'Korba', state: 'Chhattisgarh', defaultPincode: '495678' },
  { code: 'DURG', name: 'Durg', state: 'Chhattisgarh', defaultPincode: '491001' },
  // Goa
  { code: 'PANAJI', name: 'Panaji', state: 'Goa', defaultPincode: '403001' },
  { code: 'MARGAO', name: 'Margao', state: 'Goa', defaultPincode: '403601' },
  // Gujarat
  { code: 'AHMEDABAD', name: 'Ahmedabad', state: 'Gujarat', defaultPincode: '380001' },
  { code: 'SURAT', name: 'Surat', state: 'Gujarat', defaultPincode: '395001' },
  { code: 'VADODARA', name: 'Vadodara', state: 'Gujarat', defaultPincode: '390001' },
  { code: 'RAJKOT', name: 'Rajkot', state: 'Gujarat', defaultPincode: '360001' },
  { code: 'BHAVNAGAR', name: 'Bhavnagar', state: 'Gujarat', defaultPincode: '364001' },
  { code: 'JAMNAGAR', name: 'Jamnagar', state: 'Gujarat', defaultPincode: '361001' },
  { code: 'GANDHINAGAR', name: 'Gandhinagar', state: 'Gujarat', defaultPincode: '382010' },
  { code: 'JUNAGADH', name: 'Junagadh', state: 'Gujarat', defaultPincode: '362001' },
  { code: 'ANAND', name: 'Anand', state: 'Gujarat', defaultPincode: '388001' },
  // Haryana
  { code: 'GURUGRAM', name: 'Gurugram', state: 'Haryana', defaultPincode: '122001' },
  { code: 'FARIDABAD', name: 'Faridabad', state: 'Haryana', defaultPincode: '121001' },
  { code: 'PANIPAT', name: 'Panipat', state: 'Haryana', defaultPincode: '132103' },
  { code: 'AMBALA', name: 'Ambala', state: 'Haryana', defaultPincode: '134003' },
  { code: 'HISAR', name: 'Hisar', state: 'Haryana', defaultPincode: '125001' },
  { code: 'KARNAL', name: 'Karnal', state: 'Haryana', defaultPincode: '132001' },
  { code: 'ROHTAK', name: 'Rohtak', state: 'Haryana', defaultPincode: '124001' },
  // Himachal Pradesh
  { code: 'SHIMLA', name: 'Shimla', state: 'Himachal Pradesh', defaultPincode: '171001' },
  { code: 'DHARAMSHALA', name: 'Dharamshala', state: 'Himachal Pradesh', defaultPincode: '176215' },
  { code: 'SOLAN', name: 'Solan', state: 'Himachal Pradesh', defaultPincode: '173212' },
  { code: 'MANDI', name: 'Mandi', state: 'Himachal Pradesh', defaultPincode: '175001' },
  // Jharkhand
  { code: 'RANCHI', name: 'Ranchi', state: 'Jharkhand', defaultPincode: '834001' },
  { code: 'JAMSHEDPUR', name: 'Jamshedpur', state: 'Jharkhand', defaultPincode: '831001' },
  { code: 'DHANBAD', name: 'Dhanbad', state: 'Jharkhand', defaultPincode: '826001' },
  { code: 'BOKARO', name: 'Bokaro', state: 'Jharkhand', defaultPincode: '827001' },
  { code: 'HAZARIBAGH', name: 'Hazaribagh', state: 'Jharkhand', defaultPincode: '825301' },
  // Karnataka
  { code: 'BENGALURU', name: 'Bengaluru', state: 'Karnataka', defaultPincode: '560001' },
  { code: 'MYSURU', name: 'Mysuru', state: 'Karnataka', defaultPincode: '570017' },
  { code: 'MANGALURU', name: 'Mangaluru', state: 'Karnataka', defaultPincode: '575001' },
  { code: 'HUBBALLI', name: 'Hubballi', state: 'Karnataka', defaultPincode: '580020' },
  { code: 'BELAGAVI', name: 'Belagavi', state: 'Karnataka', defaultPincode: '590001' },
  { code: 'DAVANGERE', name: 'Davangere', state: 'Karnataka', defaultPincode: '577001' },
  { code: 'BALLARI', name: 'Ballari', state: 'Karnataka', defaultPincode: '583101' },
  { code: 'SHIVAMOGGA', name: 'Shivamogga', state: 'Karnataka', defaultPincode: '577201' },
  { code: 'TUMAKURU', name: 'Tumakuru', state: 'Karnataka', defaultPincode: '572101' },
  { code: 'UDUPI', name: 'Udupi', state: 'Karnataka', defaultPincode: '576101' },
  { code: 'VIJAYAPURA', name: 'Vijayapura', state: 'Karnataka', defaultPincode: '586101' },
  { code: 'KALABURAGI', name: 'Kalaburagi', state: 'Karnataka', defaultPincode: '585101' },
  // Kerala
  { code: 'THIRUVANANTHAPURAM', name: 'Thiruvananthapuram', state: 'Kerala', defaultPincode: '695001' },
  { code: 'KOCHI', name: 'Kochi', state: 'Kerala', defaultPincode: '682001' },
  { code: 'KOZHIKODE', name: 'Kozhikode', state: 'Kerala', defaultPincode: '673001' },
  { code: 'THRISSUR', name: 'Thrissur', state: 'Kerala', defaultPincode: '680001' },
  { code: 'KOLLAM', name: 'Kollam', state: 'Kerala', defaultPincode: '691001' },
  { code: 'ALAPPUZHA', name: 'Alappuzha', state: 'Kerala', defaultPincode: '688001' },
  { code: 'KANNUR', name: 'Kannur', state: 'Kerala', defaultPincode: '670001' },
  { code: 'KOTTAYAM', name: 'Kottayam', state: 'Kerala', defaultPincode: '686001' },
  { code: 'PALAKKAD', name: 'Palakkad', state: 'Kerala', defaultPincode: '678001' },
  // Madhya Pradesh
  { code: 'BHOPAL', name: 'Bhopal', state: 'Madhya Pradesh', defaultPincode: '462001' },
  { code: 'INDORE', name: 'Indore', state: 'Madhya Pradesh', defaultPincode: '452001' },
  { code: 'GWALIOR', name: 'Gwalior', state: 'Madhya Pradesh', defaultPincode: '474001' },
  { code: 'JABALPUR', name: 'Jabalpur', state: 'Madhya Pradesh', defaultPincode: '482001' },
  { code: 'UJJAIN', name: 'Ujjain', state: 'Madhya Pradesh', defaultPincode: '456001' },
  { code: 'SAGAR', name: 'Sagar', state: 'Madhya Pradesh', defaultPincode: '470001' },
  { code: 'REWA', name: 'Rewa', state: 'Madhya Pradesh', defaultPincode: '486001' },
  { code: 'SATNA', name: 'Satna', state: 'Madhya Pradesh', defaultPincode: '485001' },
  // Maharashtra
  { code: 'MUMBAI', name: 'Mumbai', state: 'Maharashtra', defaultPincode: '400001' },
  { code: 'PUNE', name: 'Pune', state: 'Maharashtra', defaultPincode: '411001' },
  { code: 'NAGPUR', name: 'Nagpur', state: 'Maharashtra', defaultPincode: '440001' },
  { code: 'NASHIK', name: 'Nashik', state: 'Maharashtra', defaultPincode: '422001' },
  { code: 'THANE', name: 'Thane', state: 'Maharashtra', defaultPincode: '400601' },
  { code: 'AURANGABAD', name: 'Aurangabad', state: 'Maharashtra', defaultPincode: '431001' },
  { code: 'SOLAPUR', name: 'Solapur', state: 'Maharashtra', defaultPincode: '413001' },
  { code: 'KOLHAPUR', name: 'Kolhapur', state: 'Maharashtra', defaultPincode: '416001' },
  { code: 'AMRAVATI', name: 'Amravati', state: 'Maharashtra', defaultPincode: '444601' },
  { code: 'NANDED', name: 'Nanded', state: 'Maharashtra', defaultPincode: '431601' },
  { code: 'SANGLI', name: 'Sangli', state: 'Maharashtra', defaultPincode: '416416' },
  { code: 'NAVI_MUMBAI', name: 'Navi Mumbai', state: 'Maharashtra', defaultPincode: '400703' },
  // Manipur
  { code: 'IMPHAL', name: 'Imphal', state: 'Manipur', defaultPincode: '795001' },
  // Meghalaya
  { code: 'SHILLONG', name: 'Shillong', state: 'Meghalaya', defaultPincode: '793001' },
  // Mizoram
  { code: 'AIZAWL', name: 'Aizawl', state: 'Mizoram', defaultPincode: '796001' },
  // Nagaland
  { code: 'KOHIMA', name: 'Kohima', state: 'Nagaland', defaultPincode: '797001' },
  { code: 'DIMAPUR', name: 'Dimapur', state: 'Nagaland', defaultPincode: '797112' },
  // Odisha
  { code: 'BHUBANESWAR', name: 'Bhubaneswar', state: 'Odisha', defaultPincode: '751001' },
  { code: 'CUTTACK', name: 'Cuttack', state: 'Odisha', defaultPincode: '753001' },
  { code: 'ROURKELA', name: 'Rourkela', state: 'Odisha', defaultPincode: '769001' },
  { code: 'BERHAMPUR', name: 'Berhampur', state: 'Odisha', defaultPincode: '760001' },
  { code: 'SAMBALPUR', name: 'Sambalpur', state: 'Odisha', defaultPincode: '768001' },
  { code: 'PURI', name: 'Puri', state: 'Odisha', defaultPincode: '752001' },
  // Punjab
  { code: 'LUDHIANA', name: 'Ludhiana', state: 'Punjab', defaultPincode: '141001' },
  { code: 'AMRITSAR', name: 'Amritsar', state: 'Punjab', defaultPincode: '143001' },
  { code: 'JALANDHAR', name: 'Jalandhar', state: 'Punjab', defaultPincode: '144001' },
  { code: 'PATIALA', name: 'Patiala', state: 'Punjab', defaultPincode: '147001' },
  { code: 'BATHINDA', name: 'Bathinda', state: 'Punjab', defaultPincode: '151001' },
  { code: 'MOHALI', name: 'Mohali', state: 'Punjab', defaultPincode: '160055' },
  // Rajasthan
  { code: 'JAIPUR', name: 'Jaipur', state: 'Rajasthan', defaultPincode: '302001' },
  { code: 'JODHPUR', name: 'Jodhpur', state: 'Rajasthan', defaultPincode: '342001' },
  { code: 'UDAIPUR', name: 'Udaipur', state: 'Rajasthan', defaultPincode: '313001' },
  { code: 'KOTA', name: 'Kota', state: 'Rajasthan', defaultPincode: '324001' },
  { code: 'AJMER', name: 'Ajmer', state: 'Rajasthan', defaultPincode: '305001' },
  { code: 'BIKANER', name: 'Bikaner', state: 'Rajasthan', defaultPincode: '334001' },
  { code: 'ALWAR', name: 'Alwar', state: 'Rajasthan', defaultPincode: '301001' },
  { code: 'BHILWARA', name: 'Bhilwara', state: 'Rajasthan', defaultPincode: '311001' },
  // Sikkim
  { code: 'GANGTOK', name: 'Gangtok', state: 'Sikkim', defaultPincode: '737101' },
  // Tamil Nadu
  { code: 'CHENNAI', name: 'Chennai', state: 'Tamil Nadu', defaultPincode: '600001' },
  { code: 'COIMBATORE', name: 'Coimbatore', state: 'Tamil Nadu', defaultPincode: '641001' },
  { code: 'MADURAI', name: 'Madurai', state: 'Tamil Nadu', defaultPincode: '625001' },
  { code: 'TIRUCHIRAPPALLI', name: 'Tiruchirappalli', state: 'Tamil Nadu', defaultPincode: '620001' },
  { code: 'SALEM', name: 'Salem', state: 'Tamil Nadu', defaultPincode: '636001' },
  { code: 'TIRUNELVELI', name: 'Tirunelveli', state: 'Tamil Nadu', defaultPincode: '627001' },
  { code: 'VELLORE', name: 'Vellore', state: 'Tamil Nadu', defaultPincode: '632001' },
  { code: 'ERODE', name: 'Erode', state: 'Tamil Nadu', defaultPincode: '638001' },
  { code: 'THANJAVUR', name: 'Thanjavur', state: 'Tamil Nadu', defaultPincode: '613001' },
  { code: 'TIRUPPUR', name: 'Tiruppur', state: 'Tamil Nadu', defaultPincode: '641601' },
  { code: 'NAGERCOIL', name: 'Nagercoil', state: 'Tamil Nadu', defaultPincode: '629001' },
  // Telangana
  { code: 'HYDERABAD', name: 'Hyderabad', state: 'Telangana', defaultPincode: '500001' },
  { code: 'WARANGAL', name: 'Warangal', state: 'Telangana', defaultPincode: '506001' },
  { code: 'NIZAMABAD', name: 'Nizamabad', state: 'Telangana', defaultPincode: '503001' },
  { code: 'KARIMNAGAR', name: 'Karimnagar', state: 'Telangana', defaultPincode: '505001' },
  { code: 'RAMAGUNDAM', name: 'Ramagundam', state: 'Telangana', defaultPincode: '505208' },
  // Tripura
  { code: 'AGARTALA', name: 'Agartala', state: 'Tripura', defaultPincode: '799001' },
  // Uttar Pradesh
  { code: 'LUCKNOW', name: 'Lucknow', state: 'Uttar Pradesh', defaultPincode: '226001' },
  { code: 'KANPUR', name: 'Kanpur', state: 'Uttar Pradesh', defaultPincode: '208001' },
  { code: 'GHAZIABAD', name: 'Ghaziabad', state: 'Uttar Pradesh', defaultPincode: '201001' },
  { code: 'AGRA', name: 'Agra', state: 'Uttar Pradesh', defaultPincode: '282001' },
  { code: 'VARANASI', name: 'Varanasi', state: 'Uttar Pradesh', defaultPincode: '221001' },
  { code: 'PRAYAGRAJ', name: 'Prayagraj', state: 'Uttar Pradesh', defaultPincode: '211001' },
  { code: 'NOIDA', name: 'Noida', state: 'Uttar Pradesh', defaultPincode: '201301' },
  { code: 'MEERUT', name: 'Meerut', state: 'Uttar Pradesh', defaultPincode: '250001' },
  { code: 'BAREILLY', name: 'Bareilly', state: 'Uttar Pradesh', defaultPincode: '243001' },
  { code: 'ALIGARH', name: 'Aligarh', state: 'Uttar Pradesh', defaultPincode: '202001' },
  { code: 'MORADABAD', name: 'Moradabad', state: 'Uttar Pradesh', defaultPincode: '244001' },
  { code: 'GORAKHPUR', name: 'Gorakhpur', state: 'Uttar Pradesh', defaultPincode: '273001' },
  { code: 'JHANSI', name: 'Jhansi', state: 'Uttar Pradesh', defaultPincode: '284001' },
  // Uttarakhand
  { code: 'DEHRADUN', name: 'Dehradun', state: 'Uttarakhand', defaultPincode: '248001' },
  { code: 'HARIDWAR', name: 'Haridwar', state: 'Uttarakhand', defaultPincode: '249401' },
  { code: 'RISHIKESH', name: 'Rishikesh', state: 'Uttarakhand', defaultPincode: '249201' },
  { code: 'HALDWANI', name: 'Haldwani', state: 'Uttarakhand', defaultPincode: '263139' },
  { code: 'NAINITAL', name: 'Nainital', state: 'Uttarakhand', defaultPincode: '263001' },
  // West Bengal
  { code: 'KOLKATA', name: 'Kolkata', state: 'West Bengal', defaultPincode: '700001' },
  { code: 'HOWRAH', name: 'Howrah', state: 'West Bengal', defaultPincode: '711101' },
  { code: 'DURGAPUR', name: 'Durgapur', state: 'West Bengal', defaultPincode: '713201' },
  { code: 'ASANSOL', name: 'Asansol', state: 'West Bengal', defaultPincode: '713301' },
  { code: 'SILIGURI', name: 'Siliguri', state: 'West Bengal', defaultPincode: '734001' },
  { code: 'DARJEELING', name: 'Darjeeling', state: 'West Bengal', defaultPincode: '734101' },
  { code: 'KHARAGPUR', name: 'Kharagpur', state: 'West Bengal', defaultPincode: '721301' },
  // Union Territories
  { code: 'NEW_DELHI', name: 'New Delhi', state: 'Delhi', defaultPincode: '110001' },
  { code: 'DELHI', name: 'Delhi', state: 'Delhi', defaultPincode: '110001' },
  { code: 'CHANDIGARH', name: 'Chandigarh', state: 'Chandigarh', defaultPincode: '160001' },
  { code: 'SRINAGAR', name: 'Srinagar', state: 'Jammu & Kashmir', defaultPincode: '190001' },
  { code: 'JAMMU', name: 'Jammu', state: 'Jammu & Kashmir', defaultPincode: '180001' },
  { code: 'LEH', name: 'Leh', state: 'Ladakh', defaultPincode: '194101' },
  { code: 'PUDUCHERRY', name: 'Puducherry', state: 'Puducherry', defaultPincode: '605001' },
  { code: 'PORT_BLAIR', name: 'Port Blair', state: 'Andaman & Nicobar Islands', defaultPincode: '744101' },
  { code: 'SILVASSA', name: 'Silvassa', state: 'Dadra & Nagar Haveli and Daman & Diu', defaultPincode: '396230' },
  { code: 'DAMAN', name: 'Daman', state: 'Dadra & Nagar Haveli and Daman & Diu', defaultPincode: '396210' },
  { code: 'KAVARATTI', name: 'Kavaratti', state: 'Lakshadweep', defaultPincode: '682555' },
];

export const BRAND = {
  name: 'WRAPSCRAP',
  tagline: 'Smart Waste Management & Recycling Marketplace',
  currency: 'INR',
  currencySymbol: '₹',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD-MM-YYYY',
  countryCode: '+91',
} as const;

export const BOOKING_LIFECYCLE = [
  'PENDING',
  'SEARCHING_COLLECTOR',
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE',
  'ARRIVED',
  'INSPECTING',
  'AWAITING_APPROVAL',
  'COMPLETED',
] as const;

export const BOOKING_TERMINAL_STATES = ['COMPLETED', 'CANCELLED', 'DISPUTED', 'FAILED'] as const;

export const BOOKING_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ['SEARCHING_COLLECTOR', 'ASSIGNED', 'CANCELLED', 'FAILED'],
  SEARCHING_COLLECTOR: ['ASSIGNED', 'CANCELLED', 'FAILED'],
  ASSIGNED: ['ACCEPTED', 'SEARCHING_COLLECTOR', 'CANCELLED', 'FAILED'],
  ACCEPTED: ['EN_ROUTE', 'CANCELLED', 'FAILED'],
  EN_ROUTE: ['ARRIVED', 'CANCELLED', 'FAILED'],
  ARRIVED: ['INSPECTING', 'CANCELLED', 'FAILED'],
  INSPECTING: ['AWAITING_APPROVAL', 'DISPUTED', 'FAILED'],
  AWAITING_APPROVAL: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['INSPECTING', 'AWAITING_APPROVAL', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: [],
};

export interface ServiceZoneConfig {
  code: string;
  name: string;
  state: string;
  center?: { lat: number; lng: number };
  radiusKm?: number;
  pincodes: string[];
  active: boolean;
}

/** Detailed zone metadata for the original launch cities. */
const CORE_ZONE_META: Record<
  string,
  { center: { lat: number; lng: number }; radiusKm: number; pincodes: string[] }
> = {
  MYSURU: {
    center: { lat: 12.2958, lng: 76.6394 },
    radiusKm: 25,
    pincodes: ['570001', '570002', '570004', '570009', '570011', '570017', '570023'],
  },
  BENGALURU: {
    center: { lat: 12.9716, lng: 77.5946 },
    radiusKm: 35,
    pincodes: ['560001', '560034', '560038', '560066', '560076', '560102'],
  },
  MANGALURU: {
    center: { lat: 12.9141, lng: 74.856 },
    radiusKm: 20,
    pincodes: ['575001', '575002', '575003', '575004'],
  },
};

/** Every Indian city in INDIA_CITIES is an active service zone by default. */
export const DEFAULT_SERVICE_ZONES: readonly ServiceZoneConfig[] = INDIA_CITIES.map((city) => {
  const meta = CORE_ZONE_META[city.code];
  return {
    code: city.code,
    name: city.name,
    state: city.state,
    ...(meta ? { center: meta.center, radiusKm: meta.radiusKm } : {}),
    pincodes: meta ? meta.pincodes : [city.defaultPincode],
    active: true,
  };
});

export const CO2_FACTORS_KG_PER_KG: Record<string, number> = {
  PAPER: 1.35,
  PLASTIC: 2.0,
  METALS: 4.5,
  ELECTRONIC_WASTE: 12.0,
  GLASS: 0.5,
  OTHER: 1.1,
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateIST(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')}`;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  throw new Error('Invalid Indian mobile number (+91 followed by 10 digits starting with 6-9)');
}
