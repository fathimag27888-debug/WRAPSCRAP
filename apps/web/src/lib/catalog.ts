import { INDIA_CITIES } from '@wrapscrap/config';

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

export interface CatalogItemExample {
  name: string;
  /** Base material for pricing. Defaults to the first material of the category. */
  materialSlug?: string;
}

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
  /** Common item types in this category. Customers can also add a custom item. */
  examples: CatalogItemExample[];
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
    examples: [
      { name: 'Daily newspaper' },
      { name: 'Sunday newspaper' },
      { name: 'Weekly magazine' },
      { name: 'Office newsletter' },
      { name: 'Old periodicals' },
      { name: 'Glossy magazine' },
      { name: 'Paper supplement' },
      { name: 'Brochures & pamphlets' },
    ],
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
    examples: [
      { name: 'Old textbook' },
      { name: 'School notebook' },
      { name: 'Novel' },
      { name: 'Office register' },
      { name: 'Storybook' },
      { name: 'Study guide' },
      { name: 'Atlas & dictionary' },
      { name: 'Spiral notebook' },
    ],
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
    examples: [
      { name: 'Shipping carton' },
      { name: 'Online order box' },
      { name: 'Moving box' },
      { name: 'Paperboard box' },
      { name: 'Tissue roll core' },
      { name: 'Kraft paper bag' },
      { name: 'Cereal box' },
      { name: 'Packaging carton' },
    ],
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
    examples: [
      { name: 'Water bottle' },
      { name: 'Cold-drink bottle' },
      { name: 'Milk jug' },
      { name: 'Cooking oil bottle' },
      { name: 'Detergent bottle' },
      { name: 'Shampoo bottle' },
      { name: 'Plastic food container' },
      { name: 'Soft drink bottle' },
    ],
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
    examples: [
      { name: 'Plastic bucket' },
      { name: 'Storage box' },
      { name: 'Plastic chair' },
      { name: 'Plastic crate' },
      { name: 'Plastic dustbin' },
      { name: 'PVC pipe fitting' },
      { name: 'Plastic tub' },
      { name: 'PP container' },
    ],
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
    examples: [
      { name: 'Iron grill' },
      { name: 'Iron gate' },
      { name: 'Steel pipe' },
      { name: 'Steel rod' },
      { name: 'Old iron utensil' },
      { name: 'Iron frame' },
      { name: 'Steel almirah' },
      { name: 'Cookware' },
    ],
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
    examples: [
      { name: 'Aluminium can' },
      { name: 'Aluminium foil' },
      { name: 'Aluminium tray' },
      { name: 'Aluminium window frame' },
      { name: 'Aluminium door frame' },
      { name: 'Aluminium ladder' },
      { name: 'Aluminium cooker' },
      { name: 'Aluminium sheet' },
    ],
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
    examples: [
      { name: 'Copper wire' },
      { name: 'Electric motor' },
      { name: 'Brass tap' },
      { name: 'Brass fitting' },
      { name: 'Copper utensil' },
      { name: 'Copper coil' },
      { name: 'Brass statue' },
      { name: 'Copper pipe' },
    ],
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
    examples: [
      { name: 'Glass bottle' },
      { name: 'Glass jar' },
      { name: 'Glass vase' },
      { name: 'Glass vessel' },
      { name: 'Glass window' },
      { name: 'Glass table top' },
      { name: 'Glass bowl' },
      { name: 'Glass tumbler' },
      { name: 'Perfume bottle' },
      { name: 'Mirror glass' },
    ],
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
    examples: [
      { name: 'Smartphone', materialSlug: 'phones-batteries' },
      { name: 'Tablet', materialSlug: 'phones-batteries' },
      { name: 'Charger', materialSlug: 'phones-batteries' },
      { name: 'Power bank', materialSlug: 'phones-batteries' },
      { name: 'Cables & adapters', materialSlug: 'phones-batteries' },
      { name: 'Laptop', materialSlug: 'laptops-computers' },
      { name: 'Desktop computer', materialSlug: 'laptops-computers' },
      { name: 'Computer monitor', materialSlug: 'laptops-computers' },
    ],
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
    examples: [
      { name: 'House wiring cable' },
      { name: 'Extension cord' },
      { name: 'Charger cable' },
      { name: 'USB cable' },
      { name: 'Copper wire coil' },
      { name: 'Appliance power cord' },
      { name: 'Industrial cable off-cut' },
      { name: 'Coaxial cable' },
    ],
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
    examples: [
      { name: 'Refrigerator', materialSlug: 'appliances' },
      { name: 'Washing machine', materialSlug: 'appliances' },
      { name: 'Air conditioner', materialSlug: 'appliances' },
      { name: 'Microwave oven', materialSlug: 'appliances' },
      { name: 'Ceiling fan', materialSlug: 'appliances' },
      { name: 'Mixer grinder', materialSlug: 'appliances' },
      { name: 'Sofa', materialSlug: 'bulky-furniture-appliances' },
      { name: 'Mattress', materialSlug: 'bulky-furniture-appliances' },
    ],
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
    examples: [
      { name: 'Mixed dry waste bag' },
      { name: 'Packaging wrapper' },
      { name: 'Plastic packet' },
      { name: 'Non-recyclable dry junk' },
      { name: 'Dry waste bag' },
      { name: 'Old sponge' },
      { name: 'Broken plastic item' },
      { name: 'Sanitary-free dry bag' },
    ],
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
    examples: [
      { name: 'Vegetable peels' },
      { name: 'Fruit peels' },
      { name: 'Food leftovers' },
      { name: 'Garden leaves' },
      { name: 'Grass clippings' },
      { name: 'Tea grounds' },
      { name: 'Coffee grounds' },
      { name: 'Flower waste' },
    ],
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
    examples: [
      { name: 'Factory scrap' },
      { name: 'Warehouse scrap' },
      { name: 'Construction metal off-cut' },
      { name: 'Packaging lot' },
      { name: 'Steel off-cut' },
      { name: 'Mixed recyclable lot' },
      { name: 'Industrial packaging' },
      { name: 'Bulk scrap lot' },
    ],
    inspection: true,
  },
];

const ITEM_DESCRIPTION_RULES: Array<[RegExp, string]> = [
  [/newspaper/i, 'Dry newspapers, folded or bundled. Remove plastic covers and keep away from moisture.'],
  [/magazine|periodical/i, 'Printed magazines or periodicals. Keep dry and remove plastic wrapping.'],
  [/newsletter|brochure|pamphlet|supplement/i, 'Printed paper inserts, brochures or supplements. Bundle them cleanly.'],
  [/textbook|guide|atlas|dictionary|novel|storybook/i, 'Books in usable or bundled condition. Keep dry and remove plastic covers.'],
  [/notebook|register/i, 'Notebooks or registers with paper pages. Spiral binding is accepted with paper.'],
  [/carton|box|packaging/i, 'Cardboard boxes or packaging cartons. Flatten them and remove tape and foam.'],
  [/tissue|kraft/i, 'Paper cores, bags or tissue rolls. Keep dry and free of plastic.'],
  [/cold-drink|soft drink|water bottle/i, 'PET beverage bottles. Rinse, drain and crush to save space.'],
  [/milk jug|oil bottle|detergent|shampoo/i, 'HDPE or rigid plastic containers. Empty and rinse before pickup.'],
  [/food container/i, 'Clean food-grade plastic container. Remove food residue and liquids.'],
  [/bucket|tub|storage box|crate|dustbin|chair|container|pipe fitting/i, 'Rigid household plastic item. Empty it and keep separate from soft plastic.'],
  [/grill|gate|pipe|rod|utensil|frame|almirah|cookware/i, 'Iron or steel scrap. Keep separate from other metals and remove plastic parts.'],
  [/aluminium|foil|tray|ladder|sheet/i, 'Aluminium scrap. Rinse cans and remove steel or plastic fittings.'],
  [/copper wire|copper coil|copper pipe|copper utensil|brass/i, 'Copper or brass scrap with high resale value. Separate from other metals.'],
  [/motor/i, 'Electric motor with copper windings. Final value is fixed after inspection.'],
  [/glass|vase|vessel|tumbler|mirror/i, 'Intact glass item. Rinse, remove caps and wrap fragile pieces separately.'],
  [/smartphone|tablet/i, 'Phone or tablet. Back up and wipe your data before pickup.'],
  [/laptop|desktop|monitor/i, 'Computer or monitor. Back up and wipe personal data before pickup.'],
  [/charger|power bank|cable|adapter/i, 'Chargers, power banks or cables. Keep them together and do not crush batteries.'],
  [/refrigerator|washing machine|air conditioner|microwave|fan|mixer|sofa|mattress/i, 'Bulky appliance or furniture item. Empty it and keep accessories together. Inspection may apply.'],
  [/wire|cord|off-cut|coaxial/i, 'Electrical cable or wire. Disconnect power and coil neatly before pickup.'],
  [/dry waste|wrapper|packet|sponge|junk|plastic item/i, 'Non-recyclable dry household waste. Bag it securely and keep it dry.'],
  [/peel|leftover|leaves|grass|tea|coffee|flower/i, 'Compostable kitchen or garden waste. Drain excess liquid and use a clean bag.'],
  [/factory|warehouse|industrial|construction|steel off-cut|recyclable lot/i, 'Bulk industrial scrap lot. Add an inventory summary and weight estimate in the description.'],
];

/** A plain-language description for a waste item example. */
export function describeWasteItem(name: string, category: CatalogCategory): string {
  for (const [pattern, description] of ITEM_DESCRIPTION_RULES) {
    if (pattern.test(name)) return description;
  }
  return `${category.shortDesc.replace(/\.$/, '')}. Keep it clean and dry for pickup.`;
}

export function findCategory(slug: string): CatalogCategory | undefined {
  return CATALOG_CATEGORIES.find((c) => c.slug === slug);
}

export function categoryForMaterialSlug(slug: string): CatalogCategory | undefined {
  return CATALOG_CATEGORIES.find((c) => c.materialSlugs.includes(slug));
}

/** All cities of India (every state and union territory) for the city picker. */
export const CITY_OPTIONS = INDIA_CITIES;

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
