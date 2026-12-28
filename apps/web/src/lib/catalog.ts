export type CategoryIconKey =
  | 'newspaper'
  | 'book'
  | 'package'
  | 'bottle'
  | 'container'
  | 'iron'
  | 'aluminium'
  | 'copper'
  | 'glass'
  | 'laptop'
  | 'cable'
  | 'appliance'
  | 'trash'
  | 'leaf'
  | 'factory';

export interface CatalogCategory {
  slug: string;
  name: string;
  shortDesc: string;
  categoryGroup: 'PAPER' | 'PLASTIC' | 'METALS' | 'ELECTRONIC_WASTE' | 'GLASS' | 'OTHER';
  materialSlugs: string[];
  icon: CategoryIconKey;
  visual: string; // gradient classes for illustration tile
  accent: string; // icon color class
  accepted: string[];
  rejected: string[];
  quality: string[];
  pickups: string[];
  inspection?: boolean;
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    slug: 'newspaper-magazines',
    name: 'Newspaper & Magazines',
    shortDesc: 'Clean dry newspapers, periodicals and glossy magazines.',
    categoryGroup: 'PAPER',
    materialSlugs: ['newspaper'],
    icon: 'newspaper',
    visual: 'from-amber-50 via-orange-50 to-orange-100',
    accent: 'text-orange-700',
    accepted: ['Daily newspapers', 'Weekend supplements', 'Magazines & periodicals', 'Office newsletters'],
    rejected: ['Soiled or oily paper', 'Wet paper', 'Wax-coated wrappers', 'Paper mixed with plastic'],
    quality: ['Keep completely dry', 'Bundle or stack neatly', 'Remove plastic covers and rubber bands'],
    pickups: ['Instant Pickup', 'Scheduled Pickup', 'Recurring Pickup'],
  },
  {
    slug: 'books-notebooks',
    name: 'Books & Notebooks',
    shortDesc: 'Old textbooks, school notebooks, novels and registers.',
    categoryGroup: 'PAPER',
    materialSlugs: ['books-notebooks'],
    icon: 'book',
    visual: 'from-sky-50 via-blue-50 to-indigo-100',
    accent: 'text-indigo-700',
    accepted: ['Textbooks & reference books', 'Notebooks & registers', 'Novels & storybooks', 'Loose study notes'],
    rejected: ['Mouldy or water-damaged books', 'Books with heavy plastic lamination', 'Spiral binding with metal waste mixed in'],
    quality: ['Bundle in boxes or stacks', 'Keep dry', 'Spiral/binder clips accepted with paper'],
    pickups: ['Instant Pickup', 'Scheduled Pickup'],
  },
  {
    slug: 'cardboard-cartons',
    name: 'Cardboard & Cartons',
    shortDesc: 'Flattened shipping boxes, packaging cartons and paperboard.',
    categoryGroup: 'PAPER',
    materialSlugs: ['cardboard'],
    icon: 'package',
    visual: 'from-yellow-50 via-amber-50 to-amber-100',
    accent: 'text-amber-700',
    accepted: ['Corrugated shipping boxes', 'Packaging cartons', 'Kraft paper bags', 'Tissue rolls & cores'],
    rejected: ['Wet or rotten cardboard', 'Waxed/oil-stained packaging', 'Cardboard with foam or bubble wrap stuck on'],
    quality: ['Flatten all boxes', 'Remove tape, foam and bubble wrap', 'Stack in bundles'],
    pickups: ['Instant Pickup', 'Scheduled Pickup', 'Bulk Pickup'],
  },
  {
    slug: 'plastic-bottles',
    name: 'Plastic Bottles',
    shortDesc: 'PET bottles, HDPE containers and clean food-grade plastics.',
    categoryGroup: 'PLASTIC',
    materialSlugs: ['pet-bottles'],
    icon: 'bottle',
    visual: 'from-cyan-50 via-sky-50 to-cyan-100',
    accent: 'text-cyan-700',
    accepted: ['PET water & cold-drink bottles', 'HDPE milk/oil jugs', 'Detergent & shampoo bottles', 'Clean food containers'],
    rejected: ['Bottles with liquid inside', 'Hazardous chemical containers', 'Polythene bags & wrappers', 'Hoses and mixed PVC'],
    quality: ['Rinse and drain all bottles', 'Remove caps labels where easy', 'Crush bottles to save space'],
    pickups: ['Instant Pickup', 'Scheduled Pickup', 'Recurring Pickup'],
  },
  {
    slug: 'plastic-containers',
    name: 'Plastic Containers',
    shortDesc: 'Buckets, storage boxes, chairs and mixed hard plastics.',
    categoryGroup: 'PLASTIC',
    materialSlugs: ['mixed-plastic'],
    icon: 'container',
    visual: 'from-teal-50 via-emerald-50 to-teal-100',
    accent: 'text-teal-700',
    accepted: ['Plastic buckets & tubs', 'Storage boxes & crates', 'Moulded plastic chairs', 'PVC/PP household fittings'],
    rejected: ['Wet or food-filled containers', 'Medical plastics and syringes', 'PVC pipes mixed with metal joints'],
    quality: ['Empty and clean', 'Separate clean rigid plastic from soft plastic'],
    pickups: ['Scheduled Pickup', 'Bulk Pickup'],
  },
  {
    slug: 'iron-steel',
    name: 'Iron & Steel',
    shortDesc: 'Grills, pipes, utensils, frames and mild steel scrap.',
    categoryGroup: 'METALS',
    materialSlugs: ['iron-steel'],
    icon: 'iron',
    visual: 'from-slate-50 via-zinc-50 to-slate-200',
    accent: 'text-slate-700',
    accepted: ['Iron grills & gates', 'Steel pipes and rods', 'Utensils & cookware', 'Old furniture frames'],
    rejected: ['Rusty scrap mixed with concrete', 'Pressurised gas cylinders', 'Scrap with asbestos lining'],
    quality: ['Keep separated from other metals', 'Remove plastic and concrete where possible'],
    pickups: ['Instant Pickup', 'Scheduled Pickup', 'Bulk Pickup'],
  },
  {
    slug: 'aluminium',
    name: 'Aluminium',
    shortDesc: 'Cans, foils, frames and extruded aluminium scrap.',
    categoryGroup: 'METALS',
    materialSlugs: ['aluminium'],
    icon: 'aluminium',
    visual: 'from-gray-50 via-slate-50 to-silver-100',
    accent: 'text-slate-600',
    accepted: ['Beverage cans', 'Aluminium foils & trays', 'Window & door frames', 'Utensils and ladders'],
    rejected: ['Cans with liquid or sealed content', 'Aluminium painted heavily with tar', 'Mixed with steel or plastic fittings'],
    quality: ['Rinse cans', 'Remove non-metal fittings', 'Keep separate from iron and copper'],
    pickups: ['Instant Pickup', 'Scheduled Pickup'],
  },
  {
    slug: 'copper',
    name: 'Copper',
    shortDesc: 'Copper wire, motors, brass fittings and high-value scrap.',
    categoryGroup: 'METALS',
    materialSlugs: ['copper-brass'],
    icon: 'copper',
    visual: 'from-orange-50 via-red-50 to-orange-100',
    accent: 'text-orange-700',
    accepted: ['Copper wires & cables', 'Electric motor windings', 'Brass taps and fittings', 'Copper utensils & coils'],
    rejected: ['Burnt or oil-soaked wire', 'Mixed cables with unknown insulation', 'Sealed electronics not inspected'],
    quality: ['Separate copper from brass', 'Cut long cables neatly', 'Inspection may be required for value'],
    pickups: ['Scheduled Pickup', 'Bulk Pickup'],
    inspection: true,
  },
  {
    slug: 'glass-bottles',
    name: 'Glass Bottles',
    shortDesc: 'Intact beverage and food glass bottles and jars.',
    categoryGroup: 'GLASS',
    materialSlugs: ['glass-bottles'],
    icon: 'glass',
    visual: 'from-emerald-50 via-green-50 to-emerald-100',
    accent: 'text-emerald-700',
    accepted: ['Beverage glass bottles', 'Food jars & perfume bottles', 'Intact glass containers'],
    rejected: ['Broken glass shards', 'Mirrors, windows and toughened glass', 'Ceramic and crockery'],
    quality: ['Rinse bottles and remove caps', 'Wrap broken glass separately and mark as fragile'],
    pickups: ['Scheduled Pickup', 'Bulk Pickup'],
  },
  {
    slug: 'electronic-waste',
    name: 'Electronic Waste',
    shortDesc: 'Phones, laptops, chargers, batteries and old electronics.',
    categoryGroup: 'ELECTRONIC_WASTE',
    materialSlugs: ['phones-batteries', 'laptops-computers'],
    icon: 'laptop',
    visual: 'from-violet-50 via-purple-50 to-fuchsia-100',
    accent: 'text-violet-700',
    accepted: ['Smartphones & tablets', 'Laptops, desktops & monitors', 'Chargers, power banks & cables', 'Printers and small electronics'],
    rejected: ['Leaking or swollen batteries', 'Medical or industrial radioactive devices', 'Electronics with hazardous liquids'],
    quality: ['Back up and wipe personal data', 'Do not crush batteries', 'Keep accessories together'],
    pickups: ['Scheduled Pickup', 'E-Waste Special Pickup'],
    inspection: true,
  },
  {
    slug: 'electrical-cables',
    name: 'Electrical Cables',
    shortDesc: 'Household wiring, extension cables and copper wire.',
    categoryGroup: 'METALS',
    materialSlugs: ['electrical-cables'],
    icon: 'cable',
    visual: 'from-red-50 via-orange-50 to-amber-100',
    accent: 'text-red-700',
    accepted: ['House wiring cables', 'Extension cords & plugs', 'Stripped copper wiring', 'Industrial cable off-cuts'],
    rejected: ['Live or energised wires', 'Cables with hazardous coatings', 'Mixed unknown wiring clusters'],
    quality: ['Coil neatly and tie with twine', 'Ensure power is disconnected', 'Final value based on copper yield inspection'],
    pickups: ['Scheduled Pickup', 'Bulk Pickup'],
    inspection: true,
  },
  {
    slug: 'appliances',
    name: 'Appliances',
    shortDesc: 'Fridges, ACs, washing machines, fans and kitchen appliances.',
    categoryGroup: 'ELECTRONIC_WASTE',
    materialSlugs: ['appliances', 'bulky-furniture-appliances'],
    icon: 'appliance',
    visual: 'from-blue-50 via-indigo-50 to-violet-100',
    accent: 'text-blue-700',
    accepted: ['Refrigerators & freezers', 'ACs & coolers', 'Washing machines & dryers', 'Microwaves, mixers & fans'],
    rejected: ['Appliances leaking refrigerant or oil', 'Commercial kitchen equipment with grease', 'Medical appliances'],
    quality: ['Empty and wipe the appliance', 'Remove water hoses and accessories', 'Final value after on-site inspection'],
    pickups: ['Scheduled Pickup', 'Bulky Pickup'],
    inspection: true,
  },
  {
    slug: 'household-dry-waste',
    name: 'Household Dry Waste',
    shortDesc: 'Mixed dry household waste for safe, responsible disposal.',
    categoryGroup: 'OTHER',
    materialSlugs: ['household-mixed-waste'],
    icon: 'trash',
    visual: 'from-lime-50 via-green-50 to-lime-100',
    accent: 'text-lime-700',
    accepted: ['Dry mixed household waste', 'Packaging films and wrappers', 'Non-recyclable dry junk', 'Sanitary-free dry waste bags'],
    rejected: ['Wet or kitchen waste mixed in', 'Hazardous / medical / sanitary waste', 'E-waste and batteries mixed in dry bags'],
    quality: ['Segregate dry from wet', 'Bag securely and keep dry', 'Disposal fee applies per kg'],
    pickups: ['Scheduled Pickup', 'Recurring Pickup', 'Apartment Collection'],
  },
  {
    slug: 'organic-waste',
    name: 'Organic Waste',
    shortDesc: 'Kitchen and compostable wet waste for safe processing.',
    categoryGroup: 'OTHER',
    materialSlugs: ['wet-organic-waste'],
    icon: 'leaf',
    visual: 'from-green-50 via-emerald-50 to-green-100',
    accent: 'text-green-700',
    accepted: ['Vegetable & fruit peels', 'Food leftovers (no packaging)', 'Garden leaves & trim', 'Tea/coffee grounds'],
    rejected: ['Plastic bags and wrappers', 'Meat/bones in large quantities', 'Chemical or hazardous liquids'],
    quality: ['Drain excess liquid', 'Use compostable or reusable bags', 'Disposal fee applies per kg'],
    pickups: ['Scheduled Pickup', 'Recurring Pickup', 'Apartment Collection'],
  },
  {
    slug: 'bulk-industrial-scrap',
    name: 'Bulk Industrial Scrap',
    shortDesc: 'Factory, warehouse and construction scrap in bulk lots.',
    categoryGroup: 'METALS',
    materialSlugs: ['bulk-industrial-scrap'],
    icon: 'factory',
    visual: 'from-stone-50 via-neutral-50 to-stone-200',
    accent: 'text-stone-700',
    accepted: ['Factory & warehouse scrap', 'Construction metal off-cuts', 'Packaging & pallet lots', 'Mixed recyclable lots'],
    rejected: ['Hazardous industrial chemical waste', 'Asbestos or contaminated material', 'Unverified sealed drums'],
    quality: ['Bulk team confirms quote on site', 'Minimum lot applies', 'Provide inventory summary in notes'],
    pickups: ['Bulk Pickup', 'Commercial Pickup'],
    inspection: true,
  },
];

export function findCategory(slug: string): CatalogCategory | undefined {
  return CATALOG_CATEGORIES.find((c) => c.slug === slug);
}

export function categoryForMaterialSlug(slug: string): CatalogCategory | undefined {
  return CATALOG_CATEGORIES.find((c) => c.materialSlugs.includes(slug));
}

export const CITY_OPTIONS = [
  { code: 'MYSURU', name: 'Mysuru', state: 'Karnataka', defaultPincode: '570017' },
  { code: 'BENGALURU', name: 'Bengaluru', state: 'Karnataka', defaultPincode: '560001' },
  { code: 'MANGALURU', name: 'Mangaluru', state: 'Karnataka', defaultPincode: '575001' },
];

export const MATERIAL_ART: Record<string, { visual: string; icon: CategoryIconKey }> = {
  'household-mixed-waste': { visual: 'from-lime-50 to-green-100', icon: 'trash' },
  'wet-organic-waste': { visual: 'from-green-50 to-emerald-100', icon: 'leaf' },
  'bulky-furniture-appliances': { visual: 'from-stone-50 to-stone-200', icon: 'appliance' },
  newspaper: { visual: 'from-amber-50 to-orange-100', icon: 'newspaper' },
  cardboard: { visual: 'from-yellow-50 to-amber-100', icon: 'package' },
  'pet-bottles': { visual: 'from-cyan-50 to-sky-100', icon: 'bottle' },
  'mixed-plastic': { visual: 'from-teal-50 to-emerald-100', icon: 'container' },
  'iron-steel': { visual: 'from-slate-50 to-slate-200', icon: 'iron' },
  aluminium: { visual: 'from-gray-50 to-slate-200', icon: 'aluminium' },
  'copper-brass': { visual: 'from-orange-50 to-orange-100', icon: 'copper' },
  'laptops-computers': { visual: 'from-violet-50 to-fuchsia-100', icon: 'laptop' },
  'phones-batteries': { visual: 'from-purple-50 to-violet-100', icon: 'laptop' },
  'glass-bottles': { visual: 'from-emerald-50 to-green-100', icon: 'glass' },
  'books-notebooks': { visual: 'from-sky-50 to-indigo-100', icon: 'book' },
  'electrical-cables': { visual: 'from-red-50 to-amber-100', icon: 'cable' },
  appliances: { visual: 'from-blue-50 to-violet-100', icon: 'appliance' },
  'bulk-industrial-scrap': { visual: 'from-stone-50 to-neutral-200', icon: 'factory' },
};

export const PICKUP_TYPE_LABELS: Record<string, string> = {
  INSTANT: 'Instant Pickup',
  SCHEDULED: 'Scheduled Pickup',
  RECURRING: 'Recurring Pickup',
  BULK: 'Bulk / Commercial',
  APARTMENT: 'Apartment Collection',
  COMMERCIAL: 'Commercial Pickup',
  SPECIAL: 'Special Pickup',
};
