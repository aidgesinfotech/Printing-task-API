require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');

const testimonials = [
  {
    name: 'Rahul Sharma',
    designation: 'Marketing Manager',
    company: 'TechVision Pvt Ltd',
    avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
    review: 'Absolutely fantastic printing quality! We ordered 5000 visiting cards and the finish was premium. Delivered on time and the CMYK accuracy was spot on. Will definitely order again for our next campaign.',
    rating: 5,
    sortOrder: 1
  },
  {
    name: 'Priya Mehta',
    designation: 'Brand Designer',
    company: 'Creative Studio',
    avatar: 'https://randomuser.me/api/portraits/women/44.jpg',
    review: 'The design studio tool is incredibly intuitive. I was able to create a complete brochure in under 30 minutes. The bleed area guides and CMYK preview saved me so much back-and-forth with the printer.',
    rating: 5,
    sortOrder: 2
  },
  {
    name: 'Amit Patel',
    designation: 'CEO',
    company: 'Patel Enterprises',
    avatar: 'https://randomuser.me/api/portraits/men/55.jpg',
    review: 'We booked a hoarding in Mumbai through this platform and the entire process was seamless. From selecting the location to payment — everything was transparent. Great ROI on our outdoor campaign.',
    rating: 5,
    sortOrder: 3
  },
  {
    name: 'Sneha Kapoor',
    designation: 'Event Coordinator',
    company: 'Celebrations Co.',
    avatar: 'https://randomuser.me/api/portraits/women/68.jpg',
    review: 'Ordered flex banners and standees for our corporate event. The quality exceeded expectations and delivery was 2 days before the deadline. The customer support team was very responsive.',
    rating: 4,
    sortOrder: 4
  },
  {
    name: 'Vikram Singh',
    designation: 'Founder',
    company: 'StartupHub India',
    avatar: 'https://randomuser.me/api/portraits/men/71.jpg',
    review: 'Used the radio ad booking feature for our product launch. The platform made it easy to compare stations, pricing, and reach. Our campaign ran smoothly and we saw a 40% spike in inquiries.',
    rating: 5,
    sortOrder: 5
  },
  {
    name: 'Ananya Reddy',
    designation: 'Social Media Head',
    company: 'GrowthBox Agency',
    avatar: 'https://randomuser.me/api/portraits/women/29.jpg',
    review: 'The influencer booking feature is a game changer. We collaborated with 3 influencers through the platform for our client\'s launch and the entire workflow — from booking to content review — was smooth.',
    rating: 5,
    sortOrder: 6
  },
  {
    name: 'Deepak Joshi',
    designation: 'Operations Head',
    company: 'Joshi Retail Chain',
    avatar: 'https://randomuser.me/api/portraits/men/43.jpg',
    review: 'We print our store signage, price tags, and promotional materials here every month. The bulk pricing is excellent and the corporate account feature with GST invoices makes accounting so much easier.',
    rating: 5,
    sortOrder: 7
  },
  {
    name: 'Kavya Nair',
    designation: 'Product Manager',
    company: 'FinTech Solutions',
    avatar: 'https://randomuser.me/api/portraits/women/52.jpg',
    review: 'Impressed by the print-ready file validation. It caught a low-DPI image in my design before I placed the order — saved me from a bad print. The 300 DPI check and bleed area tool are genuinely useful.',
    rating: 4,
    sortOrder: 8
  },
  {
    name: 'Rohan Gupta',
    designation: 'Director',
    company: 'Gupta & Associates',
    avatar: 'https://randomuser.me/api/portraits/men/88.jpg',
    review: 'Fast turnaround, excellent quality, and competitive pricing. We\'ve been using this platform for all our legal firm\'s stationery — letterheads, envelopes, folders. Consistent quality every single time.',
    rating: 5,
    sortOrder: 9
  },
  {
    name: 'Meera Iyer',
    designation: 'Head of Communications',
    company: 'EduTech Innovations',
    avatar: 'https://randomuser.me/api/portraits/women/17.jpg',
    review: 'The wallet system and GST invoice feature are perfect for our corporate procurement process. We load credits monthly and the team can place orders independently. Highly recommend for B2B clients.',
    rating: 5,
    sortOrder: 10
  }
];

async function seed() {
  try {
    console.log('Creating testimonials table if not exists...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS testimonials (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        designation VARCHAR(255),
        company VARCHAR(255),
        avatar VARCHAR(500),
        review TEXT NOT NULL,
        rating TINYINT DEFAULT 5,
        isActive TINYINT(1) DEFAULT 1,
        sortOrder INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    console.log('Checking existing testimonials...');
    const [[{ count }]] = await db.query('SELECT COUNT(*) as count FROM testimonials');

    if (count > 0) {
      console.log(`Found ${count} existing testimonials. Skipping seed to avoid duplicates.`);
      console.log('To re-seed, run: DELETE FROM testimonials; then run this script again.');
      process.exit(0);
    }

    console.log('Inserting 10 testimonials...');
    for (const t of testimonials) {
      await db.query(
        'INSERT INTO testimonials (name, designation, company, avatar, review, rating, isActive, sortOrder) VALUES (?,?,?,?,?,?,1,?)',
        [t.name, t.designation, t.company, t.avatar, t.review, t.rating, t.sortOrder]
      );
      console.log(`  ✓ ${t.name} — ${t.company}`);
    }

    console.log('\n✅ Successfully seeded 10 testimonials!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  }
}

seed();
