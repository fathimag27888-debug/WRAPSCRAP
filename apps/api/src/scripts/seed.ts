import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { DEFAULT_SERVICE_ZONES } from '@wrapscrap/config';
import { env } from '../config/env';
import {
  CollectorProfile,
  Coupon,
  CustomerProfile,
  PricingRule,
  RecyclerProfile,
  ServiceZone,
  User,
  Wallet,
  WasteMaterial,
} from '../database/entities';

const MATERIALS = [
  // OTHER (Waste & Garbage + Bulky)
  {
    slug: 'household-mixed-waste',
    name: 'Household Mixed Waste',
    categoryGroup: 'OTHER',
    grade: 'MIXED',
    unit: 'KG',
    ratePerUnitInr: 0,
    disposalFeePerUnitInr: 12,
    minQty: 2,
    co2FactorKg: 0.6,
    description: 'Bagged daily household garbage for doorstep collection & safe disposal (₹12/kg fee).',
  },
  {
    slug: 'wet-organic-waste',
    name: 'Wet & Kitchen Organic Waste',
    categoryGroup: 'OTHER',
    grade: 'MIXED',
    unit: 'KG',
    ratePerUnitInr: 0,
    disposalFeePerUnitInr: 10,
    minQty: 2,
    co2FactorKg: 0.9,
    description: 'Approved compostable kitchen and organic waste (₹10/kg fee).',
  },
  {
    slug: 'bulky-furniture-appliances',
    name: 'Furniture & Bulky Junk',
    categoryGroup: 'OTHER',
    grade: 'MIXED',
    unit: 'PIECE',
    ratePerUnitInr: 0,
    disposalFeePerUnitInr: 149,
    minQty: 1,
    co2FactorKg: 5.0,
    description: 'Old mattresses, furniture, and non-recyclable bulky items (₹149/pc fee).',
  },
  // PAPER
  {
    slug: 'newspaper',
    name: 'Newspapers & Magazines',
    categoryGroup: 'PAPER',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 15,
    disposalFeePerUnitInr: 0,
    minQty: 2,
    co2FactorKg: 1.4,
    description: 'Clean, dry newspapers, books, and magazines.',
  },
  {
    slug: 'cardboard',
    name: 'Corrugated Cardboard',
    categoryGroup: 'PAPER',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 10,
    disposalFeePerUnitInr: 0,
    minQty: 3,
    co2FactorKg: 1.2,
    description: 'Flattened shipping cartons and office paper.',
  },
  // PLASTIC
  {
    slug: 'pet-bottles',
    name: 'PET Bottles & HDPE',
    categoryGroup: 'PLASTIC',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 20,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 2.1,
    description: 'Rinsed PET bottles, HDPE containers, and packaging.',
  },
  {
    slug: 'mixed-plastic',
    name: 'Mixed Hard Plastic (PVC/PP)',
    categoryGroup: 'PLASTIC',
    grade: 'GRADE_B',
    unit: 'KG',
    ratePerUnitInr: 13,
    disposalFeePerUnitInr: 0,
    minQty: 2,
    co2FactorKg: 1.8,
    description: 'Buckets, chairs, and mixed household plastic.',
  },
  // METALS
  {
    slug: 'iron-steel',
    name: 'Iron & Steel Scrap',
    categoryGroup: 'METALS',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 30,
    disposalFeePerUnitInr: 0,
    minQty: 2,
    co2FactorKg: 2.5,
    description: 'Grills, pipes, utensils, and mild steel.',
  },
  {
    slug: 'aluminium',
    name: 'Aluminium Cans & Scrap',
    categoryGroup: 'METALS',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 115,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 9.0,
    description: 'Beverage cans, foils, and aluminium frames.',
  },
  {
    slug: 'copper-brass',
    name: 'Copper & Brass',
    categoryGroup: 'METALS',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 430,
    disposalFeePerUnitInr: 0,
    minQty: 0.5,
    co2FactorKg: 6.5,
    description: 'Copper wire, motors, and brass fittings.',
  },
  // ELECTRONIC_WASTE
  {
    slug: 'laptops-computers',
    name: 'Laptops & Computers',
    categoryGroup: 'ELECTRONIC_WASTE',
    grade: 'GRADE_A',
    unit: 'PIECE',
    ratePerUnitInr: 380,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 18.0,
    description: 'Old laptops, desktops, and monitors.',
  },
  {
    slug: 'phones-batteries',
    name: 'Phones, Chargers & Batteries',
    categoryGroup: 'ELECTRONIC_WASTE',
    grade: 'GRADE_A',
    unit: 'PIECE',
    ratePerUnitInr: 90,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 6.0,
    description: 'Smartphones, power banks, chargers, and e-components.',
  },
  // GLASS
  {
    slug: 'glass-bottles',
    name: 'Glass Bottles & Containers',
    categoryGroup: 'GLASS',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 4,
    disposalFeePerUnitInr: 0,
    minQty: 5,
    co2FactorKg: 0.5,
    description: 'Intact beverage and food glass bottles.',
  },
  // Additional marketplace categories
  {
    slug: 'books-notebooks',
    name: 'Books & Notebooks',
    categoryGroup: 'PAPER',
    grade: 'GRADE_A',
    unit: 'KG',
    ratePerUnitInr: 12,
    disposalFeePerUnitInr: 0,
    minQty: 2,
    co2FactorKg: 1.3,
    description: 'Old textbooks, notebooks, novels and office registers.',
  },
  {
    slug: 'electrical-cables',
    name: 'Electrical Cables & Wires',
    categoryGroup: 'METALS',
    grade: 'GRADE_B',
    unit: 'KG',
    ratePerUnitInr: 160,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 5.0,
    description: 'Household wiring, extension cables and stripped copper wire (inspection required).',
  },
  {
    slug: 'appliances',
    name: 'Home Appliances (Fridge, AC, Washing Machine)',
    categoryGroup: 'ELECTRONIC_WASTE',
    grade: 'GRADE_B',
    unit: 'PIECE',
    ratePerUnitInr: 220,
    disposalFeePerUnitInr: 0,
    minQty: 1,
    co2FactorKg: 32.0,
    description: 'Working or non-working large appliances. Final value depends on inspection and condition.',
  },
  {
    slug: 'bulk-industrial-scrap',
    name: 'Bulk Industrial Scrap',
    categoryGroup: 'METALS',
    grade: 'MIXED',
    unit: 'KG',
    ratePerUnitInr: 18,
    disposalFeePerUnitInr: 0,
    minQty: 50,
    co2FactorKg: 2.0,
    description: 'Factory, warehouse and construction scrap. Bulk team confirms final quote on site.',
  },
];

async function runSeed() {
  const dataSource = new DataSource({
    type: 'postgres',
    url: env.databaseUrl,
    entities: [
      User,
      CustomerProfile,
      CollectorProfile,
      RecyclerProfile,
      Wallet,
      ServiceZone,
      WasteMaterial,
      PricingRule,
      Coupon,
    ],
    synchronize: true,
    ssl: false,
  });
  await dataSource.initialize();
  console.log('Connected to PostgreSQL for WRAPSCRAP seeding...');

  const users = dataSource.getRepository(User);
  const customerProfiles = dataSource.getRepository(CustomerProfile);
  const collectorProfiles = dataSource.getRepository(CollectorProfile);
  const recyclerProfiles = dataSource.getRepository(RecyclerProfile);
  const wallets = dataSource.getRepository(Wallet);
  const serviceZones = dataSource.getRepository(ServiceZone);
  const wasteMaterials = dataSource.getRepository(WasteMaterial);
  const pricingRules = dataSource.getRepository(PricingRule);
  const coupons = dataSource.getRepository(Coupon);

  for (const z of DEFAULT_SERVICE_ZONES) {
    const existing = await serviceZones.findOne({ where: { code: z.code } });
    await serviceZones.save(
      serviceZones.create({
        ...(existing ?? {}),
        code: z.code,
        name: z.name,
        state: z.state,
        pincodes: [...z.pincodes],
        active: z.active,
      }),
    );
  }

  for (const m of MATERIALS) {
    const existing = await wasteMaterials.findOne({ where: { slug: m.slug } });
    const mat = await wasteMaterials.save(
      wasteMaterials.create({
        ...(existing ?? {}),
        ...m,
      }),
    );
    const existingRule = await pricingRules.findOne({
      where: { materialId: mat.id, cityCode: 'MYSURU' },
    });
    await pricingRules.save(
      pricingRules.create({
        ...(existingRule ?? {}),
        materialId: mat.id,
        cityCode: 'MYSURU',
        ratePerUnitInr: m.ratePerUnitInr,
        disposalFeePerUnitInr: m.disposalFeePerUnitInr,
        isActive: true,
      }),
    );
  }

  const upsertCoupon = async (data: Partial<Coupon> & { code: string }) => {
    const existing = await coupons.findOne({ where: { code: data.code } });
    await coupons.save(coupons.create({ ...(existing ?? {}), ...data }));
  };
  await upsertCoupon({
    code: 'INSTANT20',
    description: '₹20 off your instant pickup fee (₹29 → ₹9).',
    discountType: 'FLAT',
    discountValue: 20,
    maxDiscountInr: 20,
    minFeeInr: 29,
    active: true,
  });
  await upsertCoupon({
    code: 'RECYCLE25',
    description: '25% off paid pickup fees on eligible pickups (up to ₹15).',
    discountType: 'PERCENT',
    discountValue: 25,
    maxDiscountInr: 15,
    minFeeInr: 29,
    active: true,
  });

  const passwordHash = await bcrypt.hash('Wrapscrap@2026', 10);

  const upsertUser = async (data: Partial<User> & { phone: string }) => {
    const existing = await users.findOne({ where: { phone: data.phone } });
    return users.save(users.create({ ...(existing ?? {}), ...data }));
  };

  await upsertUser({
    phone: '+919900000001',
    email: 'ops@wrapscrap.in',
    name: 'Ops Admin',
    role: 'ADMIN',
    passwordHash,
  });

  const collector = await upsertUser({
    phone: '+919845000011',
    name: 'Raghavendra K',
    role: 'COLLECTOR',
    cityCode: 'MYSURU',
    passwordHash,
  });
  const existingCollector = await collectorProfiles.findOne({ where: { userId: collector.id } });
  await collectorProfiles.save(
    collectorProfiles.create({
      ...(existingCollector ?? {}),
      userId: collector.id,
      status: 'APPROVED',
      cityCode: 'MYSURU',
      serviceZone: 'VIJAYANAGAR',
      vehicleType: 'E_RICKSHAW',
      vehicleNumber: 'KA-09-EV-4021',
      idDocType: 'AADHAAR',
      idDocLast4: '8842',
      isOnline: true,
      currentLat: 12.3173,
      currentLng: 76.6258,
    }),
  );

  const recycler = await upsertUser({
    phone: '+919845000033',
    name: 'Kaveri Green Recyclers',
    role: 'RECYCLER',
    cityCode: 'MYSURU',
    passwordHash,
  });
  const existingRecycler = await recyclerProfiles.findOne({ where: { userId: recycler.id } });
  await recyclerProfiles.save(
    recyclerProfiles.create({
      ...(existingRecycler ?? {}),
      userId: recycler.id,
      businessName: 'Kaveri Green Recyclers Pvt Ltd',
      contactPerson: 'Suresh Gowda',
      address: 'Hebbal Industrial Area, Mysuru',
      cityCode: 'MYSURU',
      registrationNumber: 'KSPCB-MYS-2026-091',
      preferredCategories: ['PAPER', 'PLASTIC', 'METALS'],
      monthlyCapacityKg: 25000,
      status: 'APPROVED',
    }),
  );

  const customer = await upsertUser({
    phone: '+919845000022',
    name: 'Ananya Rao',
    role: 'CUSTOMER',
    cityCode: 'MYSURU',
    passwordHash,
  });
  const existingCustomer = await customerProfiles.findOne({ where: { userId: customer.id } });
  await customerProfiles.save(
    customerProfiles.create({ ...(existingCustomer ?? {}), userId: customer.id }),
  );
  const existingWallet = await wallets.findOne({ where: { userId: customer.id } });
  await wallets.save(wallets.create({ ...(existingWallet ?? {}), userId: customer.id }));

  console.log('WRAPSCRAP enterprise seed complete.');
  await dataSource.destroy();
}

runSeed().catch((e) => {
  console.error(e);
  process.exit(1);
});
