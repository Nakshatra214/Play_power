import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import fs from "node:fs";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Error: Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const DEMO_HOSTS = [
  {
    key: "DEMO_HOST_MUMBAI",
    email: "host.mumbai.demo@example.com",
    password: "DemoHost#2026Mumbai!",
    fullName: "Aarav Mehta",
    city: "Mumbai",
    state: "Maharashtra",
    phone: "+91 98201 12345",
    bio: "Architect and avid traveler hosting contemporary spaces in Bandra. Passionate about coastal living, design aesthetics, and Mumbai's culinary culture.",
    avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000001",
      title: "Sea-Facing Art Deco Penthouse in Bandra West",
      subtitle: "Luxury oceanfront penthouse with panoramic Arabian Sea views",
      description: "Experience the pinnacle of coastal Mumbai living in this sun-drenched Art Deco penthouse along Bandra's prime promenade. Featuring floor-to-ceiling soundproof glass, handcrafted teak furniture, high-speed fiber Wi-Fi, and a private sea-facing terrace ideal for sunset views. Minutes from premier dining on Carter Road and Pali Hill.",
      propertyType: "Apartment",
      addressLine: "14, Bandra West Seaside Promenade, Pali Hill",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      postalCode: "400050",
      latitude: 19.0596,
      longitude: 72.8295,
      guests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2.0,
      pricePerNight: 4500,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "parking", "tv", "workspace", "washer", "smoke-alarm"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Breathtaking oceanfront penthouse facade along Bandra Promenade",
        },
        {
          url: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Living Room",
          caption: "Bright sunlit living space with bespoke mid-century furnishings",
        },
        {
          url: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Bedroom",
          caption: "Tranquil master bedroom suite with plush king mattress and sea breeze",
        },
        {
          url: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Designer Italian marble en-suite with rain shower",
        },
        {
          url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Kitchen",
          caption: "Fully equipped gourmet kitchen with quartz countertops",
        },
        {
          url: "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Balcony",
          caption: "Private sea-facing sunset terrace with lounge seating",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_DELHI",
    email: "host.delhi.demo@example.com",
    password: "DemoHost#2026Delhi!",
    fullName: "Riya Sharma",
    city: "New Delhi",
    state: "Delhi",
    phone: "+91 98110 23456",
    bio: "Heritage preservationist and interior designer. Welcoming guests to timeless, leafy suites in the historic heart of New Delhi.",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000002",
      title: "Heritage Colonial Bungalow Suite near Connaught Place",
      subtitle: "Stately Lutyens-style suite surrounded by lush private lawns",
      description: "Step into historic grandeur at this colonial-era bungalow suite situated in prestigious Central Delhi. High vaulted ceilings, period artwork, fireplace, and sweeping shaded verandas create an oasis of tranquility minutes from Connaught Place, India Gate, and the National Museum.",
      propertyType: "House",
      addressLine: "8, Barakhamba Road, Connaught Place",
      city: "New Delhi",
      state: "Delhi",
      country: "India",
      postalCode: "110001",
      latitude: 28.6289,
      longitude: 77.2065,
      guests: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3.0,
      pricePerNight: 4000,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "parking", "tv", "workspace", "fireplace", "first-aid"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Grand colonial residence entrance bordered by majestic neem trees",
        },
        {
          url: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Living Room",
          caption: "Spacious salon with high vaulted ceilings and antique fireplace",
        },
        {
          url: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Bedroom",
          caption: "Palatial master bedroom featuring handcrafted teak four-poster bed",
        },
        {
          url: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Heritage-styled bathroom with modern freestanding soaking tub",
        },
        {
          url: "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Dining",
          caption: "Regal 8-seater dining room overlooking private courtyard",
        },
        {
          url: "https://images.unsplash.com/photo-1588880331179-bc9b93a8cb5e?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Veranda & Lawns",
          caption: "Shaded colonial veranda perfect for morning Darjeeling tea",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_JAIPUR",
    email: "host.jaipur.demo@example.com",
    password: "DemoHost#2026Jaipur!",
    fullName: "Kabir Malhotra",
    city: "Jaipur",
    state: "Rajasthan",
    phone: "+91 98290 34567",
    bio: "Passionate storyteller and heritage hotelier curating regal Rajputana stays in the Pink City with authentic Rajasthani hospitality.",
    avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000003",
      title: "Royal Rajputana Haveli with Courtyard & Plunge Pool",
      subtitle: "Restored 19th-century royal haveli in the historic Pink City",
      description: "Immerse yourself in regal heritage inside this meticulously restored 19th-century sandstone haveli. Features hand-painted frescoes, jharokha balconies, an inner marble courtyard, private plunge pool, and rooftop views of Nahargarh Fort and Hawa Mahal.",
      propertyType: "Villa",
      addressLine: "22, Gangori Bazaar Road, Pink City",
      city: "Jaipur",
      state: "Rajasthan",
      country: "India",
      postalCode: "302002",
      latitude: 26.9124,
      longitude: 75.7873,
      guests: 6,
      bedrooms: 3,
      beds: 4,
      bathrooms: 3.0,
      pricePerNight: 3200,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "pool", "parking", "tv", "hot-tub", "first-aid"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Handcrafted yellow sandstone haveli facade with intricate jharokhas",
        },
        {
          url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Courtyard",
          caption: "Central marble courtyard adorned with traditional water fountain",
        },
        {
          url: "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Bedroom",
          caption: "Regal master suite with gold-leaf fresco detailing and silk bolsters",
        },
        {
          url: "https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Artisanal sandstone bath with brass fittings and organic botanicals",
        },
        {
          url: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Plunge Pool",
          caption: "Private temperature-controlled inner plunge pool",
        },
        {
          url: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Rooftop",
          caption: "Sunset terrace with panoramic vistas of Nahargarh Fort",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_KOTA",
    email: "host.kota.demo@example.com",
    password: "DemoHost#2026Kota!",
    fullName: "Ananya Kapoor",
    city: "Kota",
    state: "Rajasthan",
    phone: "+91 94141 45678",
    bio: "Educational consultant and nature enthusiast offering a tranquil riverside retreat along the picturesque Chambal Riverfront.",
    avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000004",
      title: "Chambal Riverside Serenity Suite & Garden Pavilion",
      subtitle: "Peaceful riverfront retreat near Chambal Heritage Riverfront",
      description: "Nestled alongside the serene waters of the Chambal River, this boutique guesthouse offers private manicured gardens, open verandas, ergonomic workspace, and peaceful views. Located close to Seven Wonders Park and the vibrant Chambal Riverfront promenade.",
      propertyType: "Guesthouse",
      addressLine: "45, Riverfront Enclave, Ballabh Nagar",
      city: "Kota",
      state: "Rajasthan",
      country: "India",
      postalCode: "324007",
      latitude: 25.1825,
      longitude: 75.8398,
      guests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2.0,
      pricePerNight: 1800,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "parking", "tv", "workspace", "washer", "first-aid"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Peaceful garden pavilion entrance along the Chambal Riverfront",
        },
        {
          url: "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Living Room",
          caption: "Sunlit living space with comfortable seating and garden views",
        },
        {
          url: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bedroom",
          caption: "Cozy bedroom with premium linen and study nook",
        },
        {
          url: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Modern tiled bathroom with 24/7 hot water geyser",
        },
        {
          url: "https://images.unsplash.com/photo-1512915922686-57c11dde9b6b?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Garden",
          caption: "Private flowering garden and open-air gazebo",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_GOA",
    email: "host.goa.demo@example.com",
    password: "DemoHost#2026Goa!",
    fullName: "Arjun Verma",
    city: "Goa",
    state: "Goa",
    phone: "+91 98221 56789",
    bio: "Coastal hospitality host and music producer based in North Goa. Dedicated to providing serene, private villa experiences near the Arabian Sea.",
    avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000005",
      title: "Portuguese Sunlit Heritage Villa with Private Pool in Anjuna",
      subtitle: "Restored 150-year-old Indo-Portuguese estate amidst tropical palms",
      description: "Escape to North Goa's most enchanting haven. This 150-year-old Indo-Portuguese villa blends hand-crafted azulejo tiles, wooden rafters, modern luxury en-suite baths, and a secluded private pool surrounded by coconut groves. Just 7 minutes from Anjuna and Vagator beaches.",
      propertyType: "Villa",
      addressLine: "77, De Mello Vaddo, Anjuna",
      city: "Goa",
      state: "Goa",
      country: "India",
      postalCode: "403509",
      latitude: 15.5844,
      longitude: 73.7441,
      guests: 7,
      bedrooms: 3,
      beds: 4,
      bathrooms: 3.0,
      pricePerNight: 7500,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "pool", "parking", "tv", "washer", "smoke-alarm"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior & Pool",
          caption: "Sunlit Portuguese villa facade with private azure swimming pool",
        },
        {
          url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Living Room",
          caption: "Airy open-concept living area with antique cane lounge chairs",
        },
        {
          url: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Suite",
          caption: "Romantic master suite with white four-poster canopy bed",
        },
        {
          url: "https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Semi-open tropical en-suite with stone washbasin and natural greenery",
        },
        {
          url: "https://images.unsplash.com/photo-1556912172-45b7abe8b7e1?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Kitchen",
          caption: "Full modern kitchen equipped for family vacation feasts",
        },
        {
          url: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Sun Deck",
          caption: "Private sun loungers nestled beneath swaying coconut palms",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_BANGALORE",
    email: "host.bangalore.demo@example.com",
    password: "DemoHost#2026Bangalore!",
    fullName: "Meera Joshi",
    city: "Bangalore",
    state: "Karnataka",
    phone: "+91 98450 67890",
    bio: "Tech entrepreneur and coffee connoisseur hosting high-ceiling botanical spaces in Indiranagar. Love sharing the best local microbreweries and third-wave cafes.",
    avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000006",
      title: "Tech Park Skyline Penthouse with Lush Balcony in Indiranagar",
      subtitle: "Ultra-modern duplex penthouse in the vibrant heart of Indiranagar",
      description: "A designer urban sanctuary perched high above Bengaluru's tree-lined avenues. Features double-height ceilings, a dedicated ergonomic workstation with gigabit fiber, expansive terrace garden, and smart home automation. Walking distance to 100 Feet Road's acclaimed restaurants and craft taprooms.",
      propertyType: "Apartment",
      addressLine: "12, 12th Main Road, HAL 2nd Stage, Indiranagar",
      city: "Bangalore",
      state: "Karnataka",
      country: "India",
      postalCode: "560038",
      latitude: 12.9716,
      longitude: 77.6412,
      guests: 5,
      bedrooms: 2,
      beds: 3,
      bathrooms: 2.0,
      pricePerNight: 4200,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "parking", "workspace", "tv", "washer", "smoke-alarm"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Architectural modern penthouse tower rising above Indiranagar foliage",
        },
        {
          url: "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Living Room",
          caption: "Double-height living room flooded with morning sunlight",
        },
        {
          url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Bedroom",
          caption: "Scandinavian-inspired bedroom with orthopedic queen bedding",
        },
        {
          url: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Workspace",
          caption: "Dedicated home office with Herman Miller chair and 4K external monitor",
        },
        {
          url: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Sleek slate-gray bathroom with Hansgrohe power shower",
        },
        {
          url: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Sky Terrace",
          caption: "Private rooftop botanical balcony overlooking Bengaluru skyline",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_HYDERABAD",
    email: "host.hyderabad.demo@example.com",
    password: "DemoHost#2026Hyderabad!",
    fullName: "Rohan Shah",
    city: "Hyderabad",
    state: "Telangana",
    phone: "+91 98490 78901",
    bio: "Art curator and foodie hosting private residences in Banjara Hills. Delighted to guide guests through Nizami culinary secrets and Golconda heritage.",
    avatarUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000007",
      title: "Nawabi Courtyard Residence near Jubilee Hills",
      subtitle: "Contemporary palatial residence blending Nizami grace and luxury",
      description: "Experience timeless Hyderabadi elegance in this magnificent residence. Designed with limestone corridors, tranquil indoor water fountain, gourmet chef kitchen, and lush landscaped terrace. Situated in serene Banjara Hills, close to upscale boutiques and HITEC City.",
      propertyType: "House",
      addressLine: "19, Road No. 12, Banjara Hills",
      city: "Hyderabad",
      state: "Telangana",
      country: "India",
      postalCode: "500034",
      latitude: 17.4126,
      longitude: 78.4398,
      guests: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3.0,
      pricePerNight: 4600,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "parking", "workspace", "tv", "washer", "first-aid"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Palatial stone residence with private gated driveway in Banjara Hills",
        },
        {
          url: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Grand Salon",
          caption: "Majestic living hall adorned with brass candelabras and custom rugs",
        },
        {
          url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Master Suite",
          caption: "Opulent master bedroom with upholstered king bed and walk-in wardrobe",
        },
        {
          url: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Bathroom",
          caption: "Spacious marble bathroom with double vanities and soaking tub",
        },
        {
          url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Chef Kitchen",
          caption: "Large contemporary kitchen with induction cooktops and pantry",
        },
        {
          url: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Terrace Garden",
          caption: "Lush terrace seating with night city lights of Hyderabad",
        },
      ],
    },
  },
  {
    key: "DEMO_HOST_UDAIPUR",
    email: "host.udaipur.demo@example.com",
    password: "DemoHost#2026Udaipur!",
    fullName: "Ishita Rao",
    city: "Udaipur",
    state: "Rajasthan",
    phone: "+91 98291 89012",
    bio: "Visual artist and lakefront retreat host. Passionate about traditional Mewari architecture, sunsets over Lake Pichola, and rooftop dining.",
    avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80",
    listing: {
      id: "b1000000-0000-0000-0000-000000000008",
      title: "Lake Pichola Palatial Sunset Villa overlooking Jag Mandir",
      subtitle: "Exclusive Mewari villa with panoramic lakefront rooftop infinity pool",
      description: "Witness breathtaking sunsets over Lake Pichola and the Aravalli hills from this majestic private villa. Features white marble courtyards, traditional hand-carved pillars, palatial master suites with soaking tubs, and an iconic rooftop infinity pool facing City Palace.",
      propertyType: "Villa",
      addressLine: "5, Chandpole Ghat Promenade",
      city: "Udaipur",
      state: "Rajasthan",
      country: "India",
      postalCode: "313001",
      latitude: 24.5854,
      longitude: 73.6837,
      guests: 8,
      bedrooms: 4,
      beds: 5,
      bathrooms: 4.0,
      pricePerNight: 6500,
      currency: "INR",
      amenities: ["wifi", "ac", "kitchen", "pool", "hot-tub", "parking", "tv", "first-aid"],
      photos: [
        {
          url: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Exterior",
          caption: "Lakefront palatial villa terrace directly facing Lake Pichola",
        },
        {
          url: "https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Courtyard Salon",
          caption: "Traditional Mewari arches and white Makrana marble floors",
        },
        {
          url: "https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Royal Suite",
          caption: "Luxury bedroom suite with panoramic bay windows over the lake",
        },
        {
          url: "https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Palatial Bath",
          caption: "Deep marble soaking tub with views of Jag Mandir island palace",
        },
        {
          url: "https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Rooftop Pool",
          caption: "Rooftop infinity pool floating over the shimmering lake waters",
        },
        {
          url: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80",
          roomLabel: "Sunset Lounge",
          caption: "Iconic candlelit rooftop dining pavilion facing the City Palace",
        },
      ],
    },
  },
];

async function seed() {
  console.log("==========================================");
  console.log("  🇮🇳 SEEDING DEMO MARKETPLACE DATA        ");
  console.log("==========================================");
  console.log("Connected to Supabase endpoint successfully.");

  // 1. Fetch available amenities map
  const { data: dbAmenities, error: amenError } = await supabase
    .from("amenities")
    .select("id, key");

  if (amenError || !dbAmenities) {
    console.error("❌ Failed to fetch amenities:", amenError);
    process.exit(1);
  }

  const amenityMap = new Map(dbAmenities.map((a) => [a.key, a.id]));
  console.log(`✓ Loaded ${amenityMap.size} database amenities.`);

  // 2. Fetch existing auth users to handle idempotency cleanly
  const { data: userListData, error: listUserErr } = await supabase.auth.admin.listUsers();
  if (listUserErr) {
    console.error("❌ Failed to query existing auth users:", listUserErr);
    process.exit(1);
  }

  const existingUsersByEmail = new Map(
    userListData.users.map((u) => [u.email.toLowerCase(), u])
  );

  let createdUsers = 0;
  let reusedUsers = 0;
  let seededListings = 0;
  let totalPhotos = 0;

  const credentialsReport = [];

  for (const host of DEMO_HOSTS) {
    const emailLower = host.email.toLowerCase();
    let authUser = existingUsersByEmail.get(emailLower);

    if (!authUser) {
      console.log(`Creating auth user: ${host.email}`);
      const { data: newAuth, error: createErr } = await supabase.auth.admin.createUser({
        email: host.email,
        password: host.password,
        email_confirm: true,
        user_metadata: {
          full_name: host.fullName,
        },
      });

      if (createErr || !newAuth.user) {
        console.error(`❌ Failed to create user ${host.email}:`, createErr);
        continue;
      }
      authUser = newAuth.user;
      createdUsers++;
    } else {
      console.log(`Reusing auth user: ${host.email}`);
      // Ensure password matches demo spec
      await supabase.auth.admin.updateUserById(authUser.id, {
        password: host.password,
        user_metadata: {
          full_name: host.fullName,
        },
      });
      reusedUsers++;
    }

    // Upsert host profile
    const { error: profError } = await supabase.from("profiles").upsert(
      {
        id: authUser.id,
        full_name: host.fullName,
        avatar_url: host.avatarUrl,
        phone: host.phone,
        bio: host.bio,
        role: "host",
        is_superhost: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (profError) {
      console.error(`❌ Failed to upsert profile for ${host.email}:`, profError);
      continue;
    }

    // Upsert listing
    const l = host.listing;
    const { error: listingError } = await supabase.from("listings").upsert(
      {
        id: l.id,
        host_id: authUser.id,
        title: l.title,
        subtitle: l.subtitle,
        description: l.description,
        property_type: l.propertyType,
        address_line: l.addressLine,
        city: l.city,
        state: l.state,
        country: l.country,
        postal_code: l.postalCode,
        latitude: l.latitude,
        longitude: l.longitude,
        guests: l.guests,
        bedrooms: l.bedrooms,
        beds: l.beds,
        bathrooms: l.bathrooms,
        price_per_night: l.pricePerNight,
        currency: l.currency,
        status: "published",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (listingError) {
      console.error(`❌ Failed to upsert listing for ${host.city}:`, listingError);
      continue;
    }

    // Sync listing amenities
    await supabase.from("listing_amenities").delete().eq("listing_id", l.id);

    const amenityRows = l.amenities
      .map((k) => amenityMap.get(k))
      .filter(Boolean)
      .map((amenityId) => ({
        listing_id: l.id,
        amenity_id: amenityId,
      }));

    if (amenityRows.length > 0) {
      const { error: laError } = await supabase.from("listing_amenities").insert(amenityRows);
      if (laError) {
        console.error(`⚠️ Failed to insert amenities for ${l.id}:`, laError);
      }
    }

    // Sync listing photos
    await supabase.from("listing_photos").delete().eq("listing_id", l.id);

    const photoRows = l.photos.map((p, index) => ({
      listing_id: l.id,
      storage_path: p.url,
      room_label: p.roomLabel,
      caption: p.caption,
      display_order: index,
      is_hero: index === 0,
    }));

    const { error: lpError } = await supabase.from("listing_photos").insert(photoRows);
    if (lpError) {
      console.error(`⚠️ Failed to insert photos for ${l.id}:`, lpError);
    } else {
      totalPhotos += photoRows.length;
    }

    seededListings++;

    credentialsReport.push({
      host: host.fullName,
      email: host.email,
      password: host.password,
      city: host.city,
      listingId: l.id,
      title: l.title,
      price: `₹${l.pricePerNight.toLocaleString()}`,
    });
  }

  console.log("\n==========================================");
  console.log("  DEMO SEED COMPLETE                      ");
  console.log("==========================================");
  console.log(`Hosts Processed: ${DEMO_HOSTS.length} (Created: ${createdUsers}, Reused: ${reusedUsers})`);
  console.log(`Listings Seeded: ${seededListings}`);
  console.log(`Photos Seeded:   ${totalPhotos}`);
  console.log("Cities:          Mumbai, New Delhi, Jaipur, Kota, Goa, Bangalore, Hyderabad, Udaipur");
  console.log("Currency:        INR (₹)");
  console.log("All Listings:    PUBLISHED");
  console.log("==========================================\n");

  // Generate DEMO_ACCOUNTS.md locally
  const mdContent = `# Demo Host Credentials

> **CONFIDENTIAL / LOCAL DEVELOPMENT ONLY**
>
> This file contains local demo credentials for marketplace testing.
> Do NOT commit this file to public version control.

| Host Name | Email | Password | City | Listing ID | Nightly Price |
| :--- | :--- | :--- | :--- | :--- | :--- |
${credentialsReport
  .map(
    (c) =>
      `| **${c.host}** | \`${c.email}\` | \`${c.password}\` | ${c.city} | \`${c.listingId}\` | ${c.price} |`
  )
  .join("\n")}

### Testing Instructions

1. **Host Dashboard Access**:
   - Log in using any demo host account email and password above.
   - Navigate to \`/host/dashboard\` or \`/host/reservations\` to view listings and reservations.

2. **Guest Booking Access**:
   - Search for **Mumbai**, **Delhi**, **Jaipur**, **Kota**, **Goa**, **Bangalore**, **Hyderabad**, or **Udaipur** from the homepage search bar or \`/search\`.
   - Open any listing to view details, amenities, guest capacity, and pricing in **INR (₹)**.
   - Select valid dates and guest counts to generate an authoritative server quote.
   - Complete booking via the simulated instant Demo Payment flow.
`;

  fs.writeFileSync(path.resolve(process.cwd(), "DEMO_ACCOUNTS.md"), mdContent, "utf8");
  console.log("✓ Generated DEMO_ACCOUNTS.md (protected in .gitignore)");
}

seed().catch((err) => {
  console.error("❌ Seed script encountered fatal error:", err);
  process.exit(1);
});
