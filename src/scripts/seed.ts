import slugify from 'slugify';
import { connectDB, disconnectDB } from '../config/db';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { Community, ICommunity } from '../models/Community';
import { Project } from '../models/Project';
import { Lead } from '../models/Lead';
import { Transaction } from '../models/Transaction';
import { Developer } from '../models/Developer';
import { Blog } from '../models/Blog';
import { Review } from '../models/Review';
import { getRandomPropertyImages } from '../services/imageService';

const CITIES = [
  { city: 'Dubai', lng: 55.2708, lat: 25.2048 },
  { city: 'Abu Dhabi', lng: 54.3773, lat: 24.4539 },
  { city: 'Sharjah', lng: 55.4033, lat: 25.3463 },
  { city: 'Ajman', lng: 55.5136, lat: 25.4052 },
  { city: 'Ras Al Khaimah', lng: 55.9762, lat: 25.7895 },
];

const COMMUNITIES_BY_CITY: Record<string, string[]> = {
  Dubai: [
    'Dubai Marina',
    'Downtown Dubai',
    'Palm Jumeirah',
    'Jumeirah Village Circle',
    'Business Bay',
    'Dubai Hills Estate',
    'Arabian Ranches',
    'Jumeirah Beach Residence',
  ],
  'Abu Dhabi': ['Al Reem Island', 'Yas Island', 'Saadiyat Island', 'Al Raha Beach'],
  Sharjah: ['Al Majaz', 'Al Khan', 'Aljada', 'Al Nahda'],
  Ajman: ['Al Nuaimiya', 'Ajman Corniche', 'Emirates City'],
  'Ras Al Khaimah': ['Al Hamra Village', 'Mina Al Arab'],
};

const TYPES: Array<{ type: string; beds: [number, number] }> = [
  { type: 'apartment', beds: [1, 4] },
  { type: 'villa', beds: [3, 6] },
  { type: 'townhouse', beds: [2, 5] },
  { type: 'studio', beds: [0, 0] },
  { type: 'penthouse', beds: [3, 5] },
  { type: 'hotel-apartment', beds: [1, 3] },
];

const AMENITIES = [
  'pool',
  'gym',
  'parking',
  'security',
  'balcony',
  'central-ac',
  'kids-play-area',
  'concierge',
  'shared-spa',
  'pets-allowed',
];

const DEVELOPERS = ['Emaar', 'DAMAC', 'Nakheel', 'Sobha Realty', 'Aldar', 'Meraas'];
const THEMES = [
  'Popular',
  'Budget-Friendly',
  'Family',
  'Luxury',
  'Pet-Friendly',
  'Investment',
];

const rand = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(arr: T[]): T => arr[rand(0, arr.length - 1)];
const pickMany = <T,>(arr: T[], n: number): T[] =>
  [...arr].sort(() => 0.5 - Math.random()).slice(0, n);

function jitter(base: number) {
  return base + (Math.random() - 0.5) * 0.08;
}

async function seed() {
  await connectDB();

  console.log('🧹 Clearing existing data...');
  await Promise.all([
    User.deleteMany({}),
    Property.deleteMany({}),
    Community.deleteMany({}),
    Project.deleteMany({}),
    Lead.deleteMany({}),
    Transaction.deleteMany({}),
    Developer.deleteMany({}),
    Blog.deleteMany({}),
    Review.deleteMany({}),
  ]);

  // --- Admin + agents ---
  console.log('👤 Creating users...');
  await User.create({
    name: 'Admin User',
    email: 'admin@propertyportal.ae',
    password: 'password123',
    role: 'admin',
  });

  const agentSeeds = [
    { name: 'Sara Khan', agency: 'Prime Estates', phone: '+971500000001' },
    { name: 'Omar Faruk', agency: 'Skyline Realty', phone: '+971500000002' },
    { name: 'Layla Hassan', agency: 'Coastal Homes', phone: '+971500000003' },
    { name: 'Daniel Smith', agency: 'Metropolitan', phone: '+971500000004' },
    { name: 'Aisha Rahman', agency: 'Elite Properties', phone: '+971500000005' },
  ];

  const agents = await User.create(
    agentSeeds.map((a, i) => ({
      ...a,
      email: `agent${i + 1}@propertyportal.ae`,
      password: 'password123',
      role: 'agent',
      whatsapp: a.phone,
      avatar: `https://i.pravatar.cc/150?img=${i + 10}`,
    }))
  );

  // --- Communities ---
  console.log('🏘️  Creating communities...');
  const communityDocs: Array<Record<string, unknown>> = [];
  for (const { city, lng, lat } of CITIES) {
    for (const name of COMMUNITIES_BY_CITY[city] ?? []) {
      const imgs = await getRandomPropertyImages(1);
      communityDocs.push({
        name,
        slug: slugify(name, { lower: true, strict: true }),
        city,
        description: `${name} is one of ${city}'s most sought-after communities, offering a blend of lifestyle, amenities and connectivity.`,
        rating: Number((3.8 + Math.random() * 1.2).toFixed(1)),
        reviewsCount: rand(20, 500),
        image: imgs[0],
        themes: pickMany(THEMES, rand(2, 4)),
        coordinates: { type: 'Point', coordinates: [jitter(lng), jitter(lat)] },
      });
    }
  }
  const communities = (await Community.insertMany(
    communityDocs
  )) as unknown as ICommunity[];

  // --- Residents + community reviews ---
  console.log('⭐ Creating residents & reviews...');
  const residentNames = [
    'James Carter', 'Fatima Noor', 'Rahul Mehta', 'Emily Brooks', 'Yusuf Ali',
    'Chen Wei', 'Maria Garcia', 'Tariq Aziz', 'Sophie Martin', 'Hana Said',
  ];
  const residents = await User.create(
    residentNames.map((name, i) => ({
      name,
      email: `resident${i + 1}@example.com`,
      password: 'password123',
      role: 'user',
    }))
  );
  const REVIEW_COMMENTS = [
    'Great community with excellent amenities and friendly neighbours.',
    'Well maintained and very family-friendly. Highly recommend.',
    'Good connectivity and plenty of dining options nearby.',
    'Quiet and safe, perfect for families. Parking can be tight.',
    'Lovely place to live, though a bit pricey for what you get.',
    'Fantastic facilities — pool, gym and parks are top notch.',
    'Decent area, close to schools and supermarkets.',
  ];
  const reviewDocs: Array<Record<string, unknown>> = [];
  for (const community of communities) {
    const reviewers = pickMany(residents, rand(3, 7));
    let sum = 0;
    for (const reviewer of reviewers) {
      const rating = rand(3, 5);
      sum += rating;
      reviewDocs.push({
        community: community._id,
        user: reviewer._id,
        name: reviewer.name,
        rating,
        comment: pick(REVIEW_COMMENTS),
        createdAt: new Date(Date.now() - rand(0, 200) * 24 * 60 * 60 * 1000),
      });
    }
    // Headline rating/count reflect the real reviews.
    community.rating = Math.round((sum / reviewers.length) * 10) / 10;
    community.reviewsCount = reviewers.length;
    await community.save();
  }
  await Review.insertMany(reviewDocs);

  // --- Projects (off-plan) ---
  console.log('🏗️  Creating new projects...');
  const projectDocs: Array<Record<string, unknown>> = [];
  for (let i = 0; i < 12; i++) {
    const { city, lng, lat } = pick(CITIES);
    const community = pick(COMMUNITIES_BY_CITY[city]);
    const name = `${pick(['Marina', 'Park', 'Creek', 'Bay', 'Heights', 'Gardens'])} ${pick(['Residences', 'Towers', 'Villas', 'Square'])} ${i + 1}`;
    const imgs = await getRandomPropertyImages(3);
    projectDocs.push({
      name,
      slug: slugify(`${name}-${i}`, { lower: true, strict: true }),
      developer: pick(DEVELOPERS),
      city,
      community,
      description: `A landmark off-plan development by leading UAE developers in ${community}, ${city}.`,
      deliveryDate: `Q${rand(1, 4)} ${rand(2026, 2028)}`,
      launchPrice: rand(60, 250) * 10000,
      paymentPlan: pick(['60/40', '70/30', '80/20', '50/50']),
      bedsRange: `${rand(1, 2)} - ${rand(3, 5)} BR`,
      images: imgs,
      coordinates: { type: 'Point', coordinates: [jitter(lng), jitter(lat)] },
    });
  }
  await Project.insertMany(projectDocs);

  // --- Developers ---
  console.log('🏢 Creating developers...');
  const DEV_INFO: Record<string, { established: number; description: string }> = {
    Emaar: { established: 1997, description: 'Dubai\'s largest developer, behind Downtown Dubai, Burj Khalifa and Dubai Marina.' },
    DAMAC: { established: 2002, description: 'A leading luxury developer known for branded residences across the UAE.' },
    Nakheel: { established: 2000, description: 'Master developer of Palm Jumeirah and other iconic waterfront communities.' },
    'Sobha Realty': { established: 1976, description: 'A premium developer renowned for build quality and Sobha Hartland.' },
    Aldar: { established: 2004, description: 'Abu Dhabi\'s flagship developer, behind Yas Island and Saadiyat communities.' },
    Meraas: { established: 2007, description: 'Lifestyle developer behind City Walk, Bluewaters and La Mer.' },
  };
  const projectCountByDev = projectDocs.reduce<Record<string, number>>((acc, p) => {
    const d = p.developer as string;
    acc[d] = (acc[d] ?? 0) + 1;
    return acc;
  }, {});
  await Developer.insertMany(
    DEVELOPERS.map((name, i) => ({
      name,
      slug: slugify(name, { lower: true, strict: true }),
      logo: `https://i.pravatar.cc/120?img=${i + 30}`,
      description: DEV_INFO[name]?.description ?? `${name} is a leading UAE real estate developer.`,
      established: DEV_INFO[name]?.established ?? 2005,
      projectsCount: projectCountByDev[name] ?? 0,
    }))
  );

  // --- Properties ---
  console.log('🏠 Creating properties (this fetches images, may take a moment)...');
  const properties: Array<Record<string, unknown>> = [];
  let count = 0;
  const TARGET = 60;

  for (let i = 0; i < TARGET; i++) {
    const { city, lng, lat } = pick(CITIES);
    const community = pick(COMMUNITIES_BY_CITY[city]);
    const typeDef = pick(TYPES);
    const purpose: 'rent' | 'buy' = Math.random() > 0.45 ? 'buy' : 'rent';
    const beds = typeDef.type === 'studio' ? 0 : rand(typeDef.beds[0], typeDef.beds[1]);
    const baths = typeDef.type === 'studio' ? 1 : Math.max(1, beds - rand(0, 1));
    const areaSqft = rand(450, 4500);

    const price =
      purpose === 'rent'
        ? rand(35, 350) * 1000
        : rand(60, 1200) * 10000;

    const title = `${beds > 0 ? `${beds} Bedroom ` : 'Studio '}${
      typeDef.type.charAt(0).toUpperCase() + typeDef.type.slice(1).replace('-', ' ')
    } in ${community}`;

    const images = await getRandomPropertyImages(rand(4, 6));
    count++;
    if (count % 10 === 0) console.log(`   ...${count}/${TARGET}`);

    properties.push({
      title,
      slug: slugify(`${title}-${i}`, { lower: true, strict: true }),
      purpose,
      category: typeDef.type === 'office' ? 'commercial' : 'residential',
      type: typeDef.type,
      price,
      priceFrequency: purpose === 'rent' ? 'yearly' : undefined,
      beds,
      baths,
      areaSqft,
      furnished: Math.random() > 0.5,
      amenities: pickMany(AMENITIES, rand(3, 7)),
      description: `This stunning ${typeDef.type.replace('-', ' ')} in ${community}, ${city} offers ${beds || 'studio'} ${beds ? 'bedrooms' : 'living space'} with ${baths} bathroom(s) across ${areaSqft} sqft. Featuring premium finishes, modern fittings and access to world-class amenities. Ideally located with easy connectivity to schools, retail and transport.`,
      images,
      location: {
        city,
        community,
        address: `${community}, ${city}, UAE`,
        coordinates: { type: 'Point', coordinates: [jitter(lng), jitter(lat)] },
      },
      agent: pick(agents)._id,
      status: 'active',
      isVerified: Math.random() > 0.3,
      referenceNo: `PF-${rand(1000000, 9999999)}`,
      completionStatus: Math.random() > 0.8 ? 'off-plan' : 'ready',
    });
  }
  await Property.insertMany(properties);

  // --- Transactions (sold & rented price history) ---
  console.log('📈 Creating transactions...');
  const TX_TYPES = ['apartment', 'villa', 'townhouse', 'studio', 'penthouse'];
  // Base AED/sqft per city for realistic price modelling.
  const SALE_PSF: Record<string, number> = {
    Dubai: 1500,
    'Abu Dhabi': 1200,
    Sharjah: 750,
    Ajman: 550,
    'Ras Al Khaimah': 850,
  };
  const transactions: Array<Record<string, unknown>> = [];
  const TX_TARGET = 400;
  for (let i = 0; i < TX_TARGET; i++) {
    const { city, lng, lat } = pick(CITIES);
    const community = pick(COMMUNITIES_BY_CITY[city]);
    const propertyType = pick(TX_TYPES);
    const type: 'sale' | 'rent' = Math.random() > 0.4 ? 'sale' : 'rent';
    const beds = propertyType === 'studio' ? 0 : rand(1, 5);
    const areaSqft = rand(450, 4000);

    // Date within the last 18 months.
    const date = new Date(Date.now() - rand(0, 540) * 24 * 60 * 60 * 1000);

    let price: number;
    let pricePerSqft: number;
    if (type === 'sale') {
      const psf = SALE_PSF[city] * (0.8 + Math.random() * 0.6);
      price = Math.round((areaSqft * psf) / 1000) * 1000;
      pricePerSqft = Math.round(price / areaSqft);
    } else {
      // Annual rent ≈ 6-9% gross yield on an implied value.
      const psf = SALE_PSF[city] * (0.8 + Math.random() * 0.6);
      const value = areaSqft * psf;
      price = Math.round((value * (0.06 + Math.random() * 0.03)) / 1000) * 1000;
      pricePerSqft = Math.round(price / areaSqft);
    }

    transactions.push({
      type,
      propertyType,
      city,
      community,
      building: `${community} ${pick(['Tower', 'Residence', 'Heights', 'Court'])} ${rand(1, 12)}`,
      price,
      areaSqft,
      pricePerSqft,
      beds,
      date,
      coordinates: { type: 'Point', coordinates: [jitter(lng), jitter(lat)] },
    });
  }
  await Transaction.insertMany(transactions);

  // --- Blog / insights ---
  console.log('📰 Creating blog posts...');
  const BLOG_SEED = [
    {
      title: 'Dubai Real Estate Market Report 2026',
      category: 'Market Reports',
      excerpt: 'Prices, hotspots and what to expect from the UAE property market this year.',
    },
    {
      title: 'A First-Time Buyer’s Guide to Buying Property in the UAE',
      category: 'Guides',
      excerpt: 'From mortgages to DLD fees — everything you need before you buy.',
    },
    {
      title: 'Renting in Dubai: Your Complete Tenant Checklist',
      category: 'Guides',
      excerpt: 'Ejari, security deposits, agency fees and tenant rights explained.',
    },
    {
      title: 'Top 7 Communities for Families in Dubai',
      category: 'Area Guides',
      excerpt: 'Schools, parks and amenities — the best places to raise a family.',
    },
    {
      title: 'Off-Plan vs Ready Property: Which Should You Choose?',
      category: 'Guides',
      excerpt: 'Weighing payment plans, capital appreciation and handover risk.',
    },
    {
      title: 'Abu Dhabi Investment Hotspots to Watch',
      category: 'Market Reports',
      excerpt: 'Where yields are strongest across the capital right now.',
    },
  ];
  const para =
    'The UAE property market continues to mature, with sustained demand from end-users and investors alike. Buyers should weigh location, developer track record, payment flexibility and projected rental yields. Working with a verified agent and reviewing recent transaction data for the area helps ensure a fair price. Always budget for additional costs such as DLD fees, agency commission and service charges when planning your purchase or rental.';
  const blogDocs = [];
  for (const b of BLOG_SEED) {
    const imgs = await getRandomPropertyImages(1);
    blogDocs.push({
      ...b,
      slug: slugify(b.title, { lower: true, strict: true }),
      coverImage: imgs[0],
      content: [para, para, para].join('\n\n'),
      author: pick(['Property Portal Editorial', 'Market Insights Team', 'Sara Khan']),
      readMinutes: rand(3, 8),
      publishedAt: new Date(Date.now() - rand(0, 120) * 24 * 60 * 60 * 1000),
    });
  }
  await Blog.insertMany(blogDocs);

  console.log('\n✅ Seed complete:');
  console.log(`   ${agents.length} agents`);
  console.log(`   ${DEVELOPERS.length} developers`);
  console.log(`   ${communityDocs.length} communities`);
  console.log(`   ${reviewDocs.length} reviews (by ${residents.length} residents)`);
  console.log(`   ${projectDocs.length} projects`);
  console.log(`   ${properties.length} properties`);
  console.log(`   ${transactions.length} transactions`);
  console.log(`   ${blogDocs.length} blog posts`);
  console.log('\n   Login: admin@propertyportal.ae / password123');
  console.log('   Agent: agent1@propertyportal.ae / password123');

  await disconnectDB();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
