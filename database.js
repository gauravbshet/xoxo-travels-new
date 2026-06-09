const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'travel.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database at:', dbPath);
    initializeTables();
  }
});

// Promisified helper functions
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function initializeTables() {
  db.serialize(async () => {
    // 1. Flights Table
    await dbRun(`CREATE TABLE IF NOT EXISTS flights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      airline TEXT,
      airlineCode TEXT,
      logoColor TEXT,
      flightNo TEXT,
      origin TEXT,
      dest TEXT,
      price INTEGER,
      duration TEXT,
      durMin INTEGER,
      stops INTEGER,
      class TEXT,
      date TEXT
    )`);

    // 2. Bookings Table
    await dbRun(`CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      flightDetails TEXT,
      price INTEGER,
      firstName TEXT,
      lastName TEXT,
      email TEXT,
      passport TEXT,
      seat TEXT
    )`);

    // 3. Tracked Routes Table
    await dbRun(`CREATE TABLE IF NOT EXISTS trackers (
      id TEXT PRIMARY KEY,
      origin TEXT,
      dest TEXT,
      basePrice INTEGER,
      currentPrice INTEGER,
      targetPrice INTEGER,
      history TEXT,
      alertEnabled INTEGER
    )`);

    // 4. Travel Partners Table
    await dbRun(`CREATE TABLE IF NOT EXISTS partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      age INTEGER,
      gender TEXT,
      avatar TEXT,
      status TEXT,
      dest TEXT,
      destKey TEXT,
      dates TEXT,
      style TEXT,
      interests TEXT,
      bio TEXT,
      match INTEGER,
      chatReplies TEXT
    )`);

    // 5. Messages Table
    await dbRun(`CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partnerId INTEGER,
      sender TEXT,
      text TEXT,
      time TEXT
    )`);

    // 6. Buses Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS buses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operator TEXT,
      type TEXT,
      origin TEXT,
      dest TEXT,
      price INTEGER,
      duration TEXT,
      departureTime TEXT,
      arrivalTime TEXT,
      rating REAL,
      bookedSeats TEXT -- comma-separated seat numbers
    )`);

    // 7. Bus Bookings Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS bus_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      busId INTEGER,
      passengerName TEXT,
      email TEXT,
      selectedSeats TEXT,
      boardingPoint TEXT,
      droppingPoint TEXT,
      totalPrice INTEGER,
      transactionId TEXT
    )`);

    // 8. Hotels Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS hotels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      location TEXT,
      price INTEGER,
      rating INTEGER,
      userRating REAL,
      image TEXT,
      amenities TEXT,
      description TEXT,
      roomsAvailable INTEGER
    )`);

    // 9. Hotel Bookings Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS hotel_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hotelId INTEGER,
      guestName TEXT,
      email TEXT,
      roomType TEXT,
      nights INTEGER,
      checkInDate TEXT,
      totalPrice INTEGER,
      transactionId TEXT
    )`);

    // 10. Trains Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS trains (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      trainNo TEXT,
      type TEXT,
      origin TEXT,
      dest TEXT,
      price INTEGER,
      duration TEXT,
      departureTime TEXT,
      arrivalTime TEXT,
      rating REAL,
      bookedBerths TEXT
    )`);

    // 11. Train Bookings Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS train_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trainId INTEGER,
      passengerName TEXT,
      email TEXT,
      selectedBerths TEXT,
      classSelected TEXT,
      boardingPoint TEXT,
      droppingPoint TEXT,
      totalPrice INTEGER,
      transactionId TEXT
    )`);

    // 12. Famous Places Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS famous_places (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT,
      name TEXT,
      image TEXT,
      rating REAL,
      category TEXT,
      description TEXT
    )`);

    // 13. Restaurants Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS restaurants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT,
      name TEXT,
      image TEXT,
      rating REAL,
      cuisine TEXT,
      priceRange TEXT,
      description TEXT
    )`);

    // 14. Packages Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS packages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      destination TEXT,
      price INTEGER,
      duration TEXT,
      image TEXT,
      rating REAL,
      badge TEXT,
      description TEXT
    )`);

    // 15. Reviews Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author TEXT,
      avatar TEXT,
      stars INTEGER,
      text TEXT,
      fromLoc TEXT,
      tripName TEXT
    )`);

    // 16. Inquiries Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT,
      destination TEXT,
      budget INTEGER,
      date TEXT,
      requests TEXT
    )`);

    // 17. Users Table (NEW)
    await dbRun(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT,
      email TEXT,
      avatar TEXT,
      role TEXT DEFAULT 'user'
    )`);

    try {
      await dbRun(`ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'`);
    } catch (err) {
      // Column might already exist
    }

    console.log('Tables initialized. Seeding initial data if empty...');
    await seedData();
  });
}

async function seedData() {
  // Seed Flights
  const flightCount = await dbGet('SELECT COUNT(*) AS count FROM flights');
  if (flightCount.count === 0) {
    console.log('Seeding flights...');
    const flights = [
      ['American Airlines', 'AA', '#003087', 'AA-204', 'New York (JFK)', 'Paris (CDG)', 349, '7h 30m', 450, 0, 'Economy', 'Aug 17, 2025'],
      ['Delta Air Lines', 'DL', '#e31837', 'DL-88', 'Los Angeles (LAX)', 'Tokyo (NRT)', 1299, '12h 45m', 765, 1, 'Business', 'Sep 03, 2025'],
      ['Emirates', 'EK', '#c01c2d', 'EK-212', 'London (LHR)', 'Dubai (DXB)', 589, '6h 55m', 415, 0, 'Economy', 'Oct 10, 2025'],
      ['Singapore Airlines', 'SQ', '#0c2d6b', 'SQ-21', 'Singapore (SIN)', 'New York (EWR)', 4199, '18h 50m', 1130, 0, 'First', 'Nov 01, 2025'],
      ['British Airways', 'BA', '#075aaa', 'BA-312', 'New York (JFK)', 'London (LHR)', 420, '7h 05m', 425, 0, 'Economy', 'Aug 18, 2025'],
      ['Lufthansa', 'LH', '#001b44', 'LH-430', 'New York (JFK)', 'Rome (FCO)', 610, '9h 15m', 555, 1, 'Economy', 'Sep 12, 2025'],
      ['Delta Air Lines', 'DL', '#e31837', 'DL-154', 'New York (JFK)', 'Paris (CDG)', 480, '7h 40m', 460, 0, 'Economy', 'Aug 17, 2025'],
      ['American Airlines', 'AA', '#003087', 'AA-492', 'New York (JFK)', 'Paris (CDG)', 310, '9h 45m', 585, 1, 'Economy', 'Aug 17, 2025'],
      ['Singapore Airlines', 'SQ', '#0c2d6b', 'SQ-11', 'Los Angeles (LAX)', 'Tokyo (NRT)', 1540, '11h 30m', 690, 0, 'Business', 'Sep 03, 2025'],
      ['Lufthansa', 'LH', '#001b44', 'LH-710', 'London (LHR)', 'Tokyo (NRT)', 890, '14h 20m', 860, 1, 'Economy', 'Oct 02, 2025'],
      ['Emirates', 'EK', '#c01c2d', 'EK-413', 'New York (JFK)', 'Dubai (DXB)', 920, '14h 10m', 850, 1, 'Economy', 'Oct 15, 2025'],
      ['British Airways', 'BA', '#075aaa', 'BA-108', 'London (LHR)', 'Dubai (DXB)', 499, '7h 15m', 435, 0, 'Economy', 'Oct 10, 2025'],
      ['American Airlines', 'AA', '#003087', 'AA-504', 'New York (JFK)', 'Rome (FCO)', 720, '8h 20m', 500, 0, 'Business', 'Sep 12, 2025'],
      ['Delta Air Lines', 'DL', '#e31837', 'DL-289', 'Los Angeles (LAX)', 'Paris (CDG)', 899, '13h 50m', 830, 1, 'Economy', 'Aug 20, 2025']
    ];

    const stmt = db.prepare('INSERT INTO flights (airline, airlineCode, logoColor, flightNo, origin, dest, price, duration, durMin, stops, class, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const f of flights) {
      stmt.run(f);
    }
    stmt.finalize();
  }

  // Seed Trackers
  const trackerCount = await dbGet('SELECT COUNT(*) AS count FROM trackers');
  if (trackerCount.count === 0) {
    console.log('Seeding trackers...');
    const trackers = [
      ['1', 'JFK', 'CDG', 349, 349, 320, '370,365,350,355,345,349', 1],
      ['2', 'LAX', 'NRT', 1299, 1299, 1200, '1350,1330,1310,1300,1290,1299', 1],
      ['3', 'LHR', 'DXB', 589, 589, 550, '610,595,590,600,580,589', 0],
      ['4', 'SIN', 'EWR', 4199, 4199, 4000, '4300,4250,4220,4230,4180,4199', 0]
    ];

    const stmt = db.prepare('INSERT INTO trackers (id, origin, dest, basePrice, currentPrice, targetPrice, history, alertEnabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const t of trackers) {
      stmt.run(t);
    }
    stmt.finalize();
  }

  // Seed Partners
  const partnerCount = await dbGet('SELECT COUNT(*) AS count FROM partners');
  if (partnerCount.count === 0) {
    console.log('Seeding partners...');
    const partners = [
      {
        name: 'Emma Watson',
        age: 24,
        gender: 'Female',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
        status: 'online',
        dest: 'Bali, Indonesia',
        destKey: 'Bali',
        dates: 'Aug 10 — Aug 25',
        style: 'Backpacker',
        interests: 'Hiking,Yoga,Photography',
        bio: 'Backpacking through SE Asia. Looking for a travel buddy to hike Mount Batur at sunrise and explore Ubud waterfalls!',
        match: 95,
        chatReplies: JSON.stringify([
          "Hey! Yes, I am planning to hike Mount Batur in Bali. When are you arriving?",
          "That sounds awesome! I am staying in Ubud first. Have you booked a hostel yet?",
          "Let's do it! We can rent scooters and check out the waterfalls together."
        ])
      },
      {
        name: 'Aiden Thorne',
        age: 28,
        gender: 'Male',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
        status: 'online',
        dest: 'Swiss Alps',
        destKey: 'Swiss Alps',
        dates: 'Sep 12 — Sep 22',
        style: 'Adventure',
        interests: 'Snowboarding,Climbing,Hiking',
        bio: "Heading to Zermatt for snowboarding and alpine photography. Let's hit the slopes together and share some cabin rental costs.",
        match: 88,
        chatReplies: JSON.stringify([
          "Hi there! I'm planning to be in Zermatt around mid-September. How about you?",
          "Awesome, the snow should be great then. Do you have your own board?",
          "Definitely, let's catch up and coordinate the cabins!"
        ])
      },
      {
        name: 'Chloe Lin',
        age: 27,
        gender: 'Female',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
        status: 'offline',
        dest: 'Tokyo, Japan',
        destKey: 'Tokyo',
        dates: 'Oct 01 — Oct 12',
        style: 'Luxury',
        interests: 'Sushi,Shopping,Museums',
        bio: "Exploring Tokyo's high-end dining, Michelin-star ramen, and shopping districts. Looking for a partner to share hotel rooms and food tours.",
        match: 91,
        chatReplies: JSON.stringify([
          "Hello! I am so excited for the sushi crawl. Do you like ramen too?",
          "Nice! I have a reservation list of restaurants we must try. Let's do it!",
          "Awesome, let know your dates and we can book tables."
        ])
      },
      {
        name: 'Elena Rostova',
        age: 25,
        gender: 'Female',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
        status: 'online',
        dest: 'Rome, Italy',
        destKey: 'Rome',
        dates: 'Sep 05 — Sep 15',
        style: 'Culture',
        interests: 'History,Gelato,Art',
        bio: "Art history major visiting Rome and Florence. Plan to visit Vatican Museums, Colosseum, and eat endless gelato. Let's explore together!",
        match: 86,
        chatReplies: JSON.stringify([
          "Ciao! Rome is amazing. I'm visiting the Vatican on Tuesday, want to join?",
          "Perfect! We can get the best gelato afterwards. I know a secret spot.",
          "Let's meet up near the Trevi fountain!"
        ])
      },
      {
        name: 'Liam O\'Connor',
        age: 31,
        gender: 'Male',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
        status: 'offline',
        dest: 'Santorini, Greece',
        destKey: 'Santorini',
        dates: 'Jul 20 — Aug 02',
        style: 'Backpacker',
        interests: 'Sailing,Sunsets,Seafood',
        bio: 'Backpacker doing a summer tour of Greek islands. Love sunsets, sailing, and finding hidden local tavernas away from tourist crowds.',
        match: 82,
        chatReplies: JSON.stringify([
          "Hey! I'll be in Santorini next week. Are you already in Greece?",
          "The sunsets here are unbelievable. Let's grab a drink at a cliffside bar.",
          "Sounds great, let's make a plan!"
        ])
      },
      {
        name: 'Sophia Patel',
        age: 29,
        gender: 'Female',
        avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=150',
        status: 'online',
        dest: 'Dubai, UAE',
        destKey: 'Dubai',
        dates: 'Nov 10 — Nov 18',
        style: 'Luxury',
        interests: 'Architecture,Desert Safaris,Skydiving',
        bio: 'Visiting Dubai for skydiving and high-end skylines. Looking for a companion for desert sunset safaris, dining, and pool sessions.',
        match: 94,
        chatReplies: JSON.stringify([
          "Hi! Yes, planning a desert safari. Have you been to Dubai before?",
          "It's spectacular. Let's book a VIP package together!",
          "Great! I'll send you the details shortly."
        ])
      }
    ];

    const stmt = db.prepare('INSERT INTO partners (name, age, gender, avatar, status, dest, destKey, dates, style, interests, bio, match, chatReplies) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of partners) {
      stmt.run([p.name, p.age, p.gender, p.avatar, p.status, p.dest, p.destKey, p.dates, p.style, p.interests, p.bio, p.match, p.chatReplies]);
    }
    stmt.finalize();
  }

  // Seed Buses (NEW)
  const busCount = await dbGet('SELECT COUNT(*) AS count FROM buses');
  if (busCount.count === 0) {
    console.log('Seeding buses...');
    const buses = [
      ['Orange Travels', 'AC Multi-Axle Sleeper (2+1)', 'Boston (BOS)', 'New York (NYC)', 48, '4h 15m', '08:00 AM', '12:15 PM', 4.7, 'L5,L6,U10'],
      ['VRL Travels', 'A/C Sleeper (2+1)', 'Boston (BOS)', 'New York (NYC)', 35, '4h 30m', '10:30 PM', '03:00 AM', 4.3, 'L1,L2,U15'],
      ['KPN Travels', 'AC Seater (2+2)', 'Boston (BOS)', 'New York (NYC)', 28, '4h 00m', '02:00 PM', '06:00 PM', 4.1, 'L10,L11'],
      ['Greyhound Premium', 'AC Sleeper Luxury (2+1)', 'Boston (BOS)', 'New York (NYC)', 65, '4h 10m', '06:30 AM', '10:40 AM', 4.8, 'U3,U4,L18'],
      
      ['SRS Travels', 'Non-A/C Sleeper (2+1)', 'Bangalore (BLR)', 'Chennai (MAA)', 12, '6h 30m', '09:00 PM', '03:30 AM', 3.9, 'L1,L2'],
      ['Zingbus Premium', 'A/C Seater Pushback (2+2)', 'Bangalore (BLR)', 'Chennai (MAA)', 15, '6h 00m', '07:15 AM', '01:15 PM', 4.4, 'L22,L23,L24'],
      ['National Travels', 'AC Multi-Axle Sleeper (2+1)', 'Bangalore (BLR)', 'Chennai (MAA)', 22, '6h 15m', '11:00 PM', '05:15 AM', 4.6, 'L9,L10,U5,U6'],
      ['KSRTC Airavat', 'AC Club Class Seater', 'Bangalore (BLR)', 'Chennai (MAA)', 18, '5h 45m', '01:30 PM', '07:15 PM', 4.5, 'L4,L5']
    ];

    const stmt = db.prepare('INSERT INTO buses (operator, type, origin, dest, price, duration, departureTime, arrivalTime, rating, bookedSeats) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const b of buses) {
      stmt.run(b);
    }
    stmt.finalize();
  }

  // Seed Hotels (NEW)
  const hotelCount = await dbGet('SELECT COUNT(*) AS count FROM hotels');
  if (hotelCount.count === 0) {
    console.log('Seeding hotels...');
    const hotels = [
      ['The Ritz-Carlton', 'Paris', 450, 5, 9.4, 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600', 'WiFi,Pool,Spa,Gym,Breakfast,AC', 'An iconic luxury hotel in the heart of Paris, offering legendary service and refined elegance.', 12],
      ['Hotel Grand Pacific', 'Paris', 180, 4, 8.5, 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=600', 'WiFi,Breakfast,AC', 'Charming boutique hotel within walking distance of the Louvre and luxury shopping.', 25],
      ['Park Hyatt Tokyo', 'Tokyo', 380, 5, 9.2, 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=600', 'WiFi,Pool,Gym,Spa,Bar,AC', 'Sleek luxury hotel overlooking Tokyo with panoramic view, immortalized in film.', 8],
      ['Shibuya Stream Excel Hotel', 'Tokyo', 150, 4, 8.7, 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=600', 'WiFi,Gym,Breakfast,AC', 'Stylish modern lodging in Shibuya, perfect for exploring shopping and local food.', 30],
      ['Aman Venice', 'Rome', 550, 5, 9.6, 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=600', 'WiFi,Spa,Gym,AC,Garden', 'Palatial hotel on Rome outskirts with magnificent architecture and premium comfort.', 5],
      ['Hotel Colosseum View', 'Rome', 120, 3, 8.1, 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=600', 'WiFi,AC,Breakfast', 'Cozy rooms featuring direct vistas of the Colosseum and historic neighborhood walk paths.', 18],
      ['Ayana Resort & Spa', 'Bali', 220, 5, 9.3, 'https://images.unsplash.com/photo-1445019980597-93fa8acb246c?w=600', 'WiFi,Pool,Spa,Gym,Beach,Breakfast,AC', 'Cliff-top luxury resort in Bali overlooking the Indian Ocean with pristine private beaches.', 15],
      ['Ubud Hanging Gardens', 'Bali', 310, 5, 9.5, 'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=600', 'WiFi,Pool,Spa,Breakfast,AC', 'Stunning jungle retreat featuring world-famous split-level infinity pools and serene spa.', 10]
    ];

    const stmt = db.prepare('INSERT INTO hotels (name, location, price, rating, userRating, image, amenities, description, roomsAvailable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const h of hotels) {
      stmt.run(h);
    }
    stmt.finalize();
  }

  // Seed Trains (NEW)
  const trainCount = await dbGet('SELECT COUNT(*) AS count FROM trains');
  if (trainCount.count === 0) {
    console.log('Seeding trains...');
    const trains = [
      ['Gatimaan Express', '12050', 'Superfast', 'Delhi (NDLS)', 'Agra (AGC)', 15, '1h 40m', '08:10 AM', '09:50 AM', 4.8, 'LB1,LB2'],
      ['Taj Express', '12280', 'Express', 'Delhi (NDLS)', 'Agra (AGC)', 10, '2h 45m', '06:55 AM', '09:40 AM', 4.2, 'MB5,UB6'],
      ['Shatabdi Express', '12002', 'Superfast', 'Delhi (NDLS)', 'Agra (AGC)', 18, '2h 00m', '06:00 AM', '08:00 AM', 4.7, ''],
      
      ['SBC MAS Shatabdi', '12028', 'Superfast', 'Bangalore (SBC)', 'Chennai (MAS)', 20, '5h 00m', '06:00 AM', '11:00 AM', 4.6, 'LB15,UB16,SL2'],
      ['Lalbagh Express', '12608', 'Express', 'Bangalore (SBC)', 'Chennai (MAS)', 12, '5h 40m', '06:20 AM', '12:00 PM', 4.3, 'MB1,MB2'],
      
      ['Shinkansen Nozomi', 'SH-N1', 'Bullet', 'Tokyo (TYO)', 'Kyoto (KYT)', 120, '2h 15m', '09:00 AM', '11:15 AM', 4.9, 'LB3,LB4,UB7'],
      ['Shinkansen Hikari', 'SH-H2', 'Bullet', 'Tokyo (TYO)', 'Kyoto (KYT)', 105, '2h 40m', '10:30 AM', '01:10 PM', 4.7, ''],
      
      ['Amtrak Acela', 'AC-90', 'Superfast', 'New York (NYP)', 'Boston (BOS)', 85, '3h 30m', '07:00 AM', '10:30 AM', 4.6, 'LB12,UB14'],
      ['Northeast Regional', 'NR-172', 'Express', 'New York (NYP)', 'Boston (BOS)', 45, '4h 15m', '09:30 AM', '01:45 PM', 4.4, ''],
      
      ['Frecciarossa 1000', 'FR-9501', 'Bullet', 'Paris (PAR)', 'Rome (ROM)', 160, '8h 30m', '06:15 AM', '02:45 PM', 4.8, 'LB1']
    ];

    const stmt = db.prepare('INSERT INTO trains (name, trainNo, type, origin, dest, price, duration, departureTime, arrivalTime, rating, bookedBerths) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const t of trains) {
      stmt.run(t);
    }
    stmt.finalize();
  }

  // Seed Famous Places (NEW)
  const placeCount = await dbGet('SELECT COUNT(*) AS count FROM famous_places');
  if (placeCount.count === 0) {
    console.log('Seeding famous places...');
    const places = [
      ['Paris', 'Eiffel Tower', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600', 4.9, 'Historical Landmark', 'The world-famous iron lattice tower on the Champ de Mars in Paris, offering stunning panoramas of the city.'],
      ['Paris', 'Louvre Museum', 'https://images.unsplash.com/photo-1597910037318-67f4af222c73?w=600', 4.8, 'Art & Culture', 'The world\'s largest art museum and a historic monument in Paris, housing masterpieces like the Mona Lisa.'],
      ['Tokyo', 'Shibuya Crossing', 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600', 4.7, 'Landmark', 'The iconic scrambled pedestrian crossing in Tokyo, widely known as the busiest intersection in the world.'],
      ['Tokyo', 'Senso-ji Temple', 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600', 4.8, 'Culture & Religion', 'Tokyo\'s oldest and most significant Buddhist temple, featuring the majestic Thunder Gate and Nakamise shopping street.'],
      ['Rome', 'Colosseum', 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600', 4.9, 'Historical Landmark', 'The largest ancient amphitheater ever built, standing as a majestic icon of Imperial Roman history.'],
      ['Rome', 'Trevi Fountain', 'https://images.unsplash.com/photo-1529260830199-445829914358?w=600', 4.8, 'Landmark', 'An exquisite Baroque masterpiece of stone and water where visitors toss coins to ensure their return to Rome.'],
      ['Bali', 'Ubud Monkey Forest', 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600', 4.6, 'Nature & Wildlife', 'A lush sanctuary and natural habitat of Balinese long-tailed monkeys, home to sacred temples and giant banyans.'],
      ['Bali', 'Uluwatu Temple', 'https://images.unsplash.com/photo-1518548419070-ad8e4b868d4a?w=600', 4.8, 'Culture & Religion', 'A beautiful sea temple perched dramatically on a steep cliff 70 meters above the roaring waves.'],
      ['Agra', 'Taj Mahal', 'https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600', 4.9, 'Historical Landmark', 'The breathtaking white marble mausoleum built by Shah Jahan in memory of his beloved wife, and a Wonder of the World.'],
      ['Agra', 'Agra Fort', 'https://images.unsplash.com/photo-1585506942812-e72b29cef712?w=600', 4.7, 'Historical Landmark', 'A massive 16th-century red sandstone fortress that served as the main residence of the emperors of the Mughal Dynasty.']
    ];

    const stmt = db.prepare('INSERT INTO famous_places (city, name, image, rating, category, description) VALUES (?, ?, ?, ?, ?, ?)');
    for (const p of places) {
      stmt.run(p);
    }
    stmt.finalize();
  }

  // Seed Restaurants (NEW)
  const restCount = await dbGet('SELECT COUNT(*) AS count FROM restaurants');
  if (restCount.count === 0) {
    console.log('Seeding restaurants...');
    const restaurants = [
      ['Paris', 'Le Jules Verne', 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600', 4.8, 'French Fine Dining', '$$$$', 'High-end French gastronomy inside the Eiffel Tower, featuring legendary views of the Parisian skyline.'],
      ['Paris', 'Cafe de Flore', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=600', 4.5, 'French Bistro', '$$$', 'One of the oldest and most prestigious coffeehouses in Paris, celebrated for its literary history and classic menu.'],
      ['Tokyo', 'Sukiyabashi Jiro', 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=600', 4.9, 'Sushi', '$$$$', 'World-renowned 3-star Michelin sushi establishment in Ginza, run by legendary master chef Jiro Ono.'],
      ['Tokyo', 'Ichiran Ramen', 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600', 4.7, 'Japanese Ramen', '$$', 'Highly popular tonkotsu ramen chain offering solo dining booths and fully customizable flavor profiles.'],
      ['Rome', 'La Pergola', 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600', 4.9, 'Italian Fine Dining', '$$$$', 'Rome\'s premier three-Michelin-starred restaurant, serving exquisite culinary creations with panoramic views.'],
      ['Rome', 'Da Enzo al 29', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600', 4.6, 'Roman Trattoria', '$$', 'A bustling, authentic trattoria serving iconic Roman classics like Carbonara and Cacio e Pepe in Trastevere.'],
      ['Bali', 'Locavore Ubud', 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600', 4.8, 'Contemporary European / Asian', '$$$$', 'Hyper-local ingredient-driven tasting menus showcasing the incredible diversity of Indonesian produce.'],
      ['Bali', 'Naughty Nuri\'s Seminyak', 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=600', 4.6, 'BBQ & Grill', '$$', 'Famous for its legendary sticky glazed pork spare ribs and theatrical dry martinis shaken tableside.'],
      ['Agra', 'Pinch of Spice', 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600', 4.7, 'North Indian Mughlai', '$$$', 'Agra\'s top-rated restaurant, celebrated for its rich, authentic Mughlai curries, tandooris, and elegant dining space.'],
      ['Agra', 'Shankara Vegis Restaurant', 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600', 4.4, 'Indian Vegetarian', '$$', 'A colorful rooftop eatery offering budget-friendly home-style vegetarian thalis with a clear view of the Taj Mahal.']
    ];

    const stmt = db.prepare('INSERT INTO restaurants (city, name, image, rating, cuisine, priceRange, description) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const r of restaurants) {
      stmt.run(r);
    }
    stmt.finalize();
  }

  // Seed Packages (NEW)
  const packageCount = await dbGet('SELECT COUNT(*) AS count FROM packages');
  if (packageCount.count === 0) {
    console.log('Seeding packages...');
    const packages = [
      ['Bali Escape', 'Bali, Indonesia', 1499, '7 Days', 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600', 4.9, 'Best Seller', 'Indulge in a private pool villa, floating breakfast, and guided temple tours in Ubud.'],
      ['Parisian Romance', 'Paris, France', 2499, '5 Days', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600', 4.8, 'Luxury Choice', 'Enjoy a private Louvre tour, Seine dinner cruise, and five-star lodging near the Eiffel Tower.'],
      ['Tokyo Neon & Nature', 'Tokyo, Japan', 2999, '6 Days', 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600', 4.9, 'Exclusive', 'Savor Michelin-starred sushi, VIP access to teamLab Borderless, and a bullet train ride to Mt. Fuji.']
    ];
    const stmt = db.prepare('INSERT INTO packages (name, destination, price, duration, image, rating, badge, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of packages) {
      stmt.run(p);
    }
    stmt.finalize();
  }

  // Seed Reviews (NEW)
  const reviewCount = await dbGet('SELECT COUNT(*) AS count FROM reviews');
  if (reviewCount.count === 0) {
    console.log('Seeding reviews...');
    const reviews = [
      ['Sarah Jenkins', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', 5, 'Our honeymoon in Paris was absolutely flawless. The private tours and hotel selection were outstanding!', 'New York, USA', 'Parisian Romance'],
      ['Marcus Chen', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', 5, 'The attention to detail on the Bali escape was mind-blowing. Truly a luxury experience from start to finish.', 'London, UK', 'Bali Escape']
    ];
    const stmt = db.prepare('INSERT INTO reviews (author, avatar, stars, text, fromLoc, tripName) VALUES (?, ?, ?, ?, ?, ?)');
    for (const r of reviews) {
      stmt.run(r);
    }
    stmt.finalize();
  }

  // Seed Default User (NEW)
  const userCount = await dbGet('SELECT COUNT(*) AS count FROM users');
  if (userCount.count === 0) {
    console.log('Seeding default user...');
    await dbRun('INSERT INTO users (username, password, email, avatar, role) VALUES (?, ?, ?, ?, ?)', [
      'traveler',
      'traveler123',
      'traveler@luxury.com',
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
      'user'
    ]);
  }

  // Seed Default Admin (NEW)
  const adminCount = await dbGet("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'");
  if (adminCount.count === 0) {
    console.log('Seeding default administrator...');
    await dbRun('INSERT INTO users (username, password, email, avatar, role) VALUES (?, ?, ?, ?, ?)', [
      'admin',
      'admin123',
      'admin@luxury.com',
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
      'admin'
    ]);
  }
}

/* API DB HELPER CONTROLLERS */

async function getFlights(origin, dest) {
  let query = 'SELECT * FROM flights';
  const params = [];
  
  if (origin || dest) {
    query += ' WHERE';
    const conditions = [];
    if (origin) {
      conditions.push(' LOWER(origin) LIKE ?');
      params.push(`%${origin.toLowerCase()}%`);
    }
    if (dest) {
      conditions.push(' LOWER(dest) LIKE ?');
      params.push(`%${dest.toLowerCase()}%`);
    }
    query += conditions.join(' AND');
  }
  return await dbAll(query, params);
}

async function insertBooking(b) {
  const sql = `INSERT INTO bookings (flightDetails, price, firstName, lastName, email, passport, seat) VALUES (?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [b.flightDetails, b.price, b.firstName, b.lastName, b.email, b.passport, b.seat]);
}

async function getTrackers() {
  return await dbAll('SELECT * FROM trackers');
}

async function insertTracker(t) {
  const sql = `INSERT INTO trackers (id, origin, dest, basePrice, currentPrice, targetPrice, history, alertEnabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [t.id, t.origin, t.dest, t.basePrice, t.currentPrice, t.targetPrice, t.history, t.alertEnabled]);
}

async function updateTracker(id, currentPrice, history, alertEnabled) {
  const sql = `UPDATE trackers SET currentPrice = ?, history = ?, alertEnabled = ? WHERE id = ?`;
  return await dbRun(sql, [currentPrice, history, alertEnabled, id]);
}

async function deleteTracker(id) {
  return await dbRun('DELETE FROM trackers WHERE id = ?', [id]);
}

async function getPartners(dest, style, gender, onlineOnly) {
  let query = 'SELECT * FROM partners';
  const params = [];
  const conditions = [];

  if (dest && dest !== 'All') {
    conditions.push(' destKey LIKE ?');
    params.push(`%${dest}%`);
  }
  if (style && style !== 'All') {
    conditions.push(' style = ?');
    params.push(style);
  }
  if (gender && gender !== 'All') {
    conditions.push(' gender = ?');
    params.push(gender);
  }
  if (onlineOnly && onlineOnly === 'true') {
    conditions.push(" status = 'online'");
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND');
  }

  const rows = await dbAll(query, params);
  return rows.map(r => ({
    ...r,
    interests: r.interests ? r.interests.split(',') : [],
    chatReplies: JSON.parse(r.chatReplies)
  }));
}

async function getPartnerById(id) {
  const r = await dbGet('SELECT * FROM partners WHERE id = ?', [id]);
  if (!r) return null;
  return {
    ...r,
    interests: r.interests ? r.interests.split(',') : [],
    chatReplies: JSON.parse(r.chatReplies)
  };
}

async function getChats(partnerId) {
  return await dbAll('SELECT * FROM messages WHERE partnerId = ? ORDER BY id ASC', [partnerId]);
}

async function insertChat(partnerId, sender, text, time) {
  const sql = `INSERT INTO messages (partnerId, sender, text, time) VALUES (?, ?, ?, ?)`;
  return await dbRun(sql, [partnerId, sender, text, time]);
}

/* BUSES DATABASE CONTROLLERS (NEW) */

async function getBuses(origin, dest) {
  let query = 'SELECT * FROM buses';
  const params = [];
  
  if (origin || dest) {
    query += ' WHERE';
    const conditions = [];
    if (origin) {
      conditions.push(' LOWER(origin) LIKE ?');
      params.push(`%${origin.toLowerCase()}%`);
    }
    if (dest) {
      conditions.push(' LOWER(dest) LIKE ?');
      params.push(`%${dest.toLowerCase()}%`);
    }
    query += conditions.join(' AND');
  }
  return await dbAll(query, params);
}

async function getBusById(id) {
  return await dbGet('SELECT * FROM buses WHERE id = ?', [id]);
}

async function insertBusBooking(b) {
  const sql = `INSERT INTO bus_bookings (busId, passengerName, email, selectedSeats, boardingPoint, droppingPoint, totalPrice, transactionId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [b.busId, b.passengerName, b.email, b.selectedSeats, b.boardingPoint, b.droppingPoint, b.totalPrice, b.transactionId]);
}

async function updateBusBookedSeats(id, bookedSeats) {
  const sql = `UPDATE buses SET bookedSeats = ? WHERE id = ?`;
  return await dbRun(sql, [bookedSeats, id]);
}

/* HOTELS DATABASE CONTROLLERS (NEW) */

async function getHotels(location) {
  let query = 'SELECT * FROM hotels';
  const params = [];
  if (location && location !== 'All') {
    query += ' WHERE LOWER(location) LIKE ?';
    params.push(`%${location.toLowerCase()}%`);
  }
  return await dbAll(query, params);
}

async function getHotelById(id) {
  return await dbGet('SELECT * FROM hotels WHERE id = ?', [id]);
}

async function insertHotelBooking(b) {
  const sql = `INSERT INTO hotel_bookings (hotelId, guestName, email, roomType, nights, checkInDate, totalPrice, transactionId) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [b.hotelId, b.guestName, b.email, b.roomType, b.nights, b.checkInDate, b.totalPrice, b.transactionId]);
}

async function updateHotelRooms(id, count) {
  const sql = `UPDATE hotels SET roomsAvailable = ? WHERE id = ?`;
  return await dbRun(sql, [count, id]);
}

/* CANCELLATION DATABASE CONTROLLERS (NEW) */

async function getFlightBookings() {
  return await dbAll('SELECT * FROM bookings ORDER BY id DESC');
}

async function getBusBookings() {
  return await dbAll('SELECT * FROM bus_bookings ORDER BY id DESC');
}

async function getHotelBookings() {
  return await dbAll('SELECT * FROM hotel_bookings ORDER BY id DESC');
}

async function cancelFlightBooking(id) {
  return await dbRun('DELETE FROM bookings WHERE id = ?', [id]);
}

async function cancelBusBooking(id) {
  const booking = await dbGet('SELECT * FROM bus_bookings WHERE id = ?', [id]);
  if (booking) {
    const bus = await dbGet('SELECT * FROM buses WHERE id = ?', [booking.busId]);
    if (bus && bus.bookedSeats) {
      const seatsToCancel = booking.selectedSeats.split(',');
      let currentBooked = bus.bookedSeats.split(',');
      currentBooked = currentBooked.filter(s => !seatsToCancel.includes(s)).join(',');
      await dbRun('UPDATE buses SET bookedSeats = ? WHERE id = ?', [currentBooked, booking.busId]);
    }
    return await dbRun('DELETE FROM bus_bookings WHERE id = ?', [id]);
  }
  return null;
}

async function cancelHotelBooking(id) {
  const booking = await dbGet('SELECT * FROM hotel_bookings WHERE id = ?', [id]);
  if (booking) {
    const hotel = await dbGet('SELECT * FROM hotels WHERE id = ?', [booking.hotelId]);
    if (hotel) {
      await dbRun('UPDATE hotels SET roomsAvailable = ? WHERE id = ?', [hotel.roomsAvailable + 1, booking.hotelId]);
    }
    return await dbRun('DELETE FROM hotel_bookings WHERE id = ?', [id]);
  }
  return null;
}

/* TRAINS DATABASE CONTROLLERS (NEW) */

async function getTrains(origin, dest) {
  let query = 'SELECT * FROM trains';
  const params = [];
  
  if (origin || dest) {
    query += ' WHERE';
    const conditions = [];
    if (origin) {
      conditions.push(' LOWER(origin) LIKE ?');
      params.push(`%${origin.toLowerCase()}%`);
    }
    if (dest) {
      conditions.push(' LOWER(dest) LIKE ?');
      params.push(`%${dest.toLowerCase()}%`);
    }
    query += conditions.join(' AND');
  }
  return await dbAll(query, params);
}

async function getTrainById(id) {
  return await dbGet('SELECT * FROM trains WHERE id = ?', [id]);
}

async function insertTrainBooking(b) {
  const sql = `INSERT INTO train_bookings (trainId, passengerName, email, selectedBerths, classSelected, boardingPoint, droppingPoint, totalPrice, transactionId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [b.trainId, b.passengerName, b.email, b.selectedBerths, b.classSelected, b.boardingPoint, b.droppingPoint, b.totalPrice, b.transactionId]);
}

async function updateTrainBookedBerths(id, bookedBerths) {
  const sql = `UPDATE trains SET bookedBerths = ? WHERE id = ?`;
  return await dbRun(sql, [bookedBerths, id]);
}

async function getTrainBookings() {
  return await dbAll('SELECT * FROM train_bookings ORDER BY id DESC');
}

async function cancelTrainBooking(id) {
  const booking = await dbGet('SELECT * FROM train_bookings WHERE id = ?', [id]);
  if (booking) {
    const train = await dbGet('SELECT * FROM trains WHERE id = ?', [booking.trainId]);
    if (train && train.bookedBerths) {
      const berthsToCancel = booking.selectedBerths.split(',').map(s => s.trim());
      let currentBooked = train.bookedBerths.split(',').map(s => s.trim());
      currentBooked = currentBooked.filter(s => !berthsToCancel.includes(s)).join(',');
      await dbRun('UPDATE trains SET bookedBerths = ? WHERE id = ?', [currentBooked, booking.trainId]);
    }
    return await dbRun('DELETE FROM train_bookings WHERE id = ?', [id]);
  }
  return null;
}

/* EXPLORE DATABASE CONTROLLERS (NEW) */

async function getExplorePlaces(city) {
  let query = 'SELECT * FROM famous_places';
  const params = [];
  if (city && city !== 'All') {
    query += ' WHERE LOWER(city) LIKE ?';
    params.push(`%${city.toLowerCase()}%`);
  }
  return await dbAll(query, params);
}

async function getExploreRestaurants(city) {
  let query = 'SELECT * FROM restaurants';
  const params = [];
  if (city && city !== 'All') {
    query += ' WHERE LOWER(city) LIKE ?';
    params.push(`%${city.toLowerCase()}%`);
  }
  return await dbAll(query, params);
}

/* ADMIN INVENTORY MANAGEMENT DATABASE CONTROLLERS */

async function insertFlight(f) {
  const sql = `INSERT INTO flights (airline, airlineCode, logoColor, flightNo, origin, dest, price, duration, durMin, stops, class, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [f.airline, f.airlineCode, f.logoColor, f.flightNo, f.origin, f.dest, f.price, f.duration, f.durMin, f.stops, f.class, f.date]);
}

async function deleteFlight(id) {
  return await dbRun('DELETE FROM flights WHERE id = ?', [id]);
}

async function insertBus(b) {
  const sql = `INSERT INTO buses (operator, type, origin, dest, price, duration, departureTime, arrivalTime, rating, bookedSeats) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [b.operator, b.type, b.origin, b.dest, b.price, b.duration, b.departureTime, b.arrivalTime, b.rating || 5.0, b.bookedSeats || '']);
}

async function deleteBus(id) {
  return await dbRun('DELETE FROM buses WHERE id = ?', [id]);
}

async function insertTrain(t) {
  const sql = `INSERT INTO trains (name, trainNo, type, origin, dest, price, duration, departureTime, arrivalTime, rating, bookedBerths) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [t.name, t.trainNo, t.type, t.origin, t.dest, t.price, t.duration, t.departureTime, t.arrivalTime, t.rating || 5.0, t.bookedBerths || '']);
}

async function deleteTrain(id) {
  return await dbRun('DELETE FROM trains WHERE id = ?', [id]);
}

async function insertHotel(h) {
  const sql = `INSERT INTO hotels (name, location, price, rating, userRating, image, amenities, description, roomsAvailable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [h.name, h.location, h.price, h.rating || 5, h.userRating || 5.0, h.image || '', h.amenities || '', h.description || '', h.roomsAvailable || 10]);
}

async function deleteHotel(id) {
  return await dbRun('DELETE FROM hotels WHERE id = ?', [id]);
}

async function insertExplorePlace(p) {
  const sql = `INSERT INTO famous_places (city, name, image, rating, category, description) VALUES (?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [p.city, p.name, p.image || '', p.rating || 5.0, p.category || '', p.description || '']);
}

async function deleteExplorePlace(id) {
  return await dbRun('DELETE FROM famous_places WHERE id = ?', [id]);
}

async function insertExploreRestaurant(r) {
  const sql = `INSERT INTO restaurants (city, name, image, rating, cuisine, priceRange, description) VALUES (?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [r.city, r.name, r.image || '', r.rating || 5.0, r.cuisine || '', r.priceRange || '$$', r.description || '']);
}

async function deleteExploreRestaurant(id) {
  return await dbRun('DELETE FROM restaurants WHERE id = ?', [id]);
}

/* PACKAGES DATABASE CONTROLLERS (NEW) */
async function getDbPackages() {
  return await dbAll('SELECT * FROM packages ORDER BY id DESC');
}

async function insertPackage(p) {
  const sql = `INSERT INTO packages (name, destination, price, duration, image, rating, badge, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [p.name, p.destination, p.price, p.duration, p.image || '', p.rating || 5.0, p.badge || '', p.description || '']);
}

async function deletePackage(id) {
  return await dbRun('DELETE FROM packages WHERE id = ?', [id]);
}

/* REVIEWS DATABASE CONTROLLERS (NEW) */
async function getDbReviews() {
  return await dbAll('SELECT * FROM reviews ORDER BY id DESC');
}

async function insertReview(r) {
  const sql = `INSERT INTO reviews (author, avatar, stars, text, fromLoc, tripName) VALUES (?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [r.author, r.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150', r.stars || 5, r.text, r.fromLoc || '', r.tripName || '']);
}

/* INQUIRIES DATABASE CONTROLLERS (NEW) */
async function getInquiries() {
  return await dbAll('SELECT * FROM inquiries ORDER BY id DESC');
}

async function insertInquiry(inq) {
  const sql = `INSERT INTO inquiries (name, email, destination, budget, date, requests) VALUES (?, ?, ?, ?, ?, ?)`;
  return await dbRun(sql, [inq.name, inq.email, inq.destination, inq.budget || 0, inq.date || '', inq.requests || '']);
}

async function deleteInquiry(id) {
  return await dbRun('DELETE FROM inquiries WHERE id = ?', [id]);
}

/* USERS DATABASE CONTROLLERS (NEW) */
async function insertUser(u) {
  const sql = `INSERT INTO users (username, password, email, avatar) VALUES (?, ?, ?, ?)`;
  return await dbRun(sql, [u.username, u.password, u.email, u.avatar]);
}

async function getUserByUsername(username) {
  return await dbGet('SELECT * FROM users WHERE username = ?', [username]);
}

module.exports = {
  getFlights,
  insertBooking,
  getTrackers,
  insertTracker,
  updateTracker,
  deleteTracker,
  getPartners,
  getPartnerById,
  getChats,
  insertChat,
  getBuses,
  getBusById,
  insertBusBooking,
  updateBusBookedSeats,
  getHotels,
  getHotelById,
  insertHotelBooking,
  updateHotelRooms,
  getFlightBookings,
  getBusBookings,
  getHotelBookings,
  cancelFlightBooking,
  cancelBusBooking,
  cancelHotelBooking,
  getTrains,
  getTrainById,
  insertTrainBooking,
  updateTrainBookedBerths,
  getTrainBookings,
  cancelTrainBooking,
  getExplorePlaces,
  getExploreRestaurants,
  
  // Admin controllers
  insertFlight,
  deleteFlight,
  insertBus,
  deleteBus,
  insertTrain,
  deleteTrain,
  insertHotel,
  deleteHotel,
  insertExplorePlace,
  deleteExplorePlace,
  insertExploreRestaurant,
  deleteExploreRestaurant,
  
  // New luxury modules controllers
  getDbPackages,
  insertPackage,
  deletePackage,
  getDbReviews,
  insertReview,
  getInquiries,
  insertInquiry,
  deleteInquiry,
  
  // User Authentication
  insertUser,
  getUserByUsername
};

