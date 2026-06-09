const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const db = require('./database');

const path = require('path');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// --- ADMIN SESSION STORES & AUTHENTICATION MIDDLEWARE ---
const activeAdminTokens = new Set();

function requireAdminAuth(req, res, next) {
  const token = req.headers['authorization'];
  if (!token || !activeAdminTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Admin access required.' });
  }
  next();
}

app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    const user = await db.getUserByUsername(username);
    if (!user || user.password !== password || user.role !== 'admin') {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }
    const token = `admin-token-${Date.now()}-${Math.random().toString(36).substring(2)}`;
    activeAdminTokens.add(token);
    res.json({
      success: true,
      token,
      user: {
        username: user.username,
        email: user.email,
        avatar: user.avatar
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Protect administrative endpoints
app.use('/api/bookings', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/bus-bookings', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/hotel-bookings', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/train-bookings', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/flights', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/buses', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/trains', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/hotels', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/explore/places', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/explore/restaurants', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/packages', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});
app.use('/api/inquiries', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE') {
    return requireAdminAuth(req, res, next);
  }
  next();
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});


// 1. Flight API routes
app.get('/api/flights', async (req, res) => {
  try {
    const { origin, dest } = req.query;
    const flights = await db.getFlights(origin, dest);
    res.json(flights);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings', async (req, res) => {
  try {
    const result = await db.insertBooking(req.body);
    res.status(201).json({ id: result.lastID, message: 'Booking confirmed!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Ticker Alert API routes
app.get('/api/trackers', async (req, res) => {
  try {
    const trackers = await db.getTrackers();
    const parsed = trackers.map(t => ({
      ...t,
      history: t.history ? t.history.split(',').map(Number) : [],
      alertEnabled: !!t.alertEnabled
    }));
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trackers', async (req, res) => {
  try {
    const t = req.body;
    const trackerData = {
      id: t.id || String(Date.now()),
      origin: t.origin,
      dest: t.dest,
      basePrice: t.basePrice,
      currentPrice: t.currentPrice,
      targetPrice: t.targetPrice,
      history: Array.isArray(t.history) ? t.history.join(',') : t.history,
      alertEnabled: t.alertEnabled ? 1 : 0
    };
    await db.insertTracker(trackerData);
    res.status(201).json({ id: trackerData.id, message: 'Tracker registered' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trackers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { currentPrice, history, alertEnabled } = req.body;
    const histStr = Array.isArray(history) ? history.join(',') : history;
    await db.updateTracker(id, currentPrice, histStr, alertEnabled ? 1 : 0);
    res.json({ message: 'Tracker updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trackers/:id', async (req, res) => {
  try {
    await db.deleteTracker(req.params.id);
    res.json({ message: 'Tracker deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Traveler Partners Hub routes
app.get('/api/partners', async (req, res) => {
  try {
    const { dest, style, gender, online } = req.query;
    const partners = await db.getPartners(dest, style, gender, online);
    res.json(partners);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/chats/:partnerId', async (req, res) => {
  try {
    const chats = await db.getChats(Number(req.params.partnerId));
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Bus API routes (NEW)
app.get('/api/buses', async (req, res) => {
  try {
    const { origin, dest } = req.query;
    const buses = await db.getBuses(origin, dest);
    res.json(buses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bus-bookings', async (req, res) => {
  try {
    const { busId, passengerName, email, selectedSeats, boardingPoint, droppingPoint, totalPrice, transactionId } = req.body;
    
    // Save booking to DB
    const result = await db.insertBusBooking(req.body);
    
    // Get the bus to update its booked seats
    const bus = await db.getBusById(busId);
    let currentBooked = bus.bookedSeats ? bus.bookedSeats.split(',') : [];
    const newSeats = selectedSeats.split(',');
    currentBooked = [...new Set([...currentBooked, ...newSeats])].join(',');
    
    await db.updateBusBookedSeats(busId, currentBooked);

    res.status(201).json({ id: result.lastID, message: 'Bus ticket booked successfully!', bookedSeats: currentBooked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Simulated Payment Gateway Checkout route (NEW)
app.post('/api/pay', (req, res) => {
  const { cardNumber, cardName, expiry, cvv, amount } = req.body;
  
  if (!cardNumber || !cardName || !expiry || !cvv || !amount) {
    return res.status(400).json({ success: false, error: 'Missing payment details.' });
  }
  
  // Basic mock card validations
  const cleanCard = cardNumber.replace(/\s+/g, '');
  if (cleanCard.length < 15 || cleanCard.length > 16 || isNaN(cleanCard)) {
    return res.status(422).json({ success: false, error: 'Invalid card number format.' });
  }
  if (cvv.length !== 3 && cvv.length !== 4) {
    return res.status(422).json({ success: false, error: 'Invalid CVV code.' });
  }

  // Simulate payment processing delay (1.5 seconds)
  setTimeout(() => {
    const transactionId = 'TXN-' + Math.floor(10000000 + Math.random() * 90000000);
    res.json({
      success: true,
      transactionId: transactionId,
      message: 'Payment authorized successfully!',
      amount: amount
    });
  }, 1500);
});

// 6. Hotels API routes (NEW)
app.get('/api/hotels', async (req, res) => {
  try {
    const { location } = req.query;
    const hotels = await db.getHotels(location);
    res.json(hotels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/hotel-bookings', async (req, res) => {
  try {
    const { hotelId, guestName, email, roomType, nights, checkInDate, totalPrice, transactionId } = req.body;
    
    // Save hotel booking
    const result = await db.insertHotelBooking(req.body);
    
    // Decrease room counts
    const hotel = await db.getHotelById(hotelId);
    if (hotel) {
      await db.updateHotelRooms(hotelId, Math.max(0, hotel.roomsAvailable - 1));
    }
    
    res.status(201).json({ id: result.lastID, message: 'Hotel booked successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Get All Bookings for Dashboard (NEW)
app.get('/api/bookings', async (req, res) => {
  try {
    const bookings = await db.getFlightBookings();
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bus-bookings', async (req, res) => {
  try {
    const bookings = await db.getBusBookings();
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/hotel-bookings', async (req, res) => {
  try {
    const bookings = await db.getHotelBookings();
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/train-bookings', async (req, res) => {
  try {
    const bookings = await db.getTrainBookings();
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Trains search and book API routes
app.get('/api/trains', async (req, res) => {
  try {
    const { origin, dest } = req.query;
    const trains = await db.getTrains(origin, dest);
    res.json(trains);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/train-bookings', async (req, res) => {
  try {
    const { trainId, passengerName, email, selectedBerths, classSelected, boardingPoint, droppingPoint, totalPrice, transactionId } = req.body;
    
    // Save booking
    const result = await db.insertTrainBooking(req.body);
    
    // Update booked berths
    const train = await db.getTrainById(trainId);
    let currentBooked = train.bookedBerths ? train.bookedBerths.split(',').map(s => s.trim()) : [];
    const newBerths = selectedBerths.split(',').map(s => s.trim());
    currentBooked = [...new Set([...currentBooked, ...newBerths])].filter(Boolean).join(',');
    
    await db.updateTrainBookedBerths(trainId, currentBooked);

    res.status(201).json({ id: result.lastID, message: 'Train ticket booked successfully!', bookedBerths: currentBooked });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Explore Guides API route
app.get('/api/explore', async (req, res) => {
  try {
    const { city } = req.query;
    const places = await db.getExplorePlaces(city);
    const restaurants = await db.getExploreRestaurants(city);
    res.json({ places, restaurants });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Cancellation endpoints (NEW)
app.delete('/api/bookings/:id', async (req, res) => {
  try {
    await db.cancelFlightBooking(Number(req.params.id));
    res.json({ success: true, message: 'Flight booking cancelled.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bus-bookings/:id', async (req, res) => {
  try {
    await db.cancelBusBooking(Number(req.params.id));
    res.json({ success: true, message: 'Bus booking cancelled and seats released.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/hotel-bookings/:id', async (req, res) => {
  try {
    await db.cancelHotelBooking(Number(req.params.id));
    res.json({ success: true, message: 'Hotel booking cancelled and rooms restored.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/train-bookings/:id', async (req, res) => {
  try {
    await db.cancelTrainBooking(Number(req.params.id));
    res.json({ success: true, message: 'Train booking cancelled and berths released.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN INVENTORY MANAGEMENT ENDPOINTS ---

// Flights
app.post('/api/flights', async (req, res) => {
  try {
    const result = await db.insertFlight(req.body);
    res.status(201).json({ id: result.lastID, message: 'Flight added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/flights/:id', async (req, res) => {
  try {
    await db.deleteFlight(Number(req.params.id));
    res.json({ success: true, message: 'Flight deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buses
app.post('/api/buses', async (req, res) => {
  try {
    const result = await db.insertBus(req.body);
    res.status(201).json({ id: result.lastID, message: 'Bus added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/buses/:id', async (req, res) => {
  try {
    await db.deleteBus(Number(req.params.id));
    res.json({ success: true, message: 'Bus deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Trains
app.post('/api/trains', async (req, res) => {
  try {
    const result = await db.insertTrain(req.body);
    res.status(201).json({ id: result.lastID, message: 'Train added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trains/:id', async (req, res) => {
  try {
    await db.deleteTrain(Number(req.params.id));
    res.json({ success: true, message: 'Train deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Hotels
app.post('/api/hotels', async (req, res) => {
  try {
    const result = await db.insertHotel(req.body);
    res.status(201).json({ id: result.lastID, message: 'Hotel added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/hotels/:id', async (req, res) => {
  try {
    await db.deleteHotel(Number(req.params.id));
    res.json({ success: true, message: 'Hotel deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Explore Places
app.post('/api/explore/places', async (req, res) => {
  try {
    const result = await db.insertExplorePlace(req.body);
    res.status(201).json({ id: result.lastID, message: 'Explore place added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/explore/places/:id', async (req, res) => {
  try {
    await db.deleteExplorePlace(Number(req.params.id));
    res.json({ success: true, message: 'Explore place deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Explore Restaurants
app.post('/api/explore/restaurants', async (req, res) => {
  try {
    const result = await db.insertExploreRestaurant(req.body);
    res.status(201).json({ id: result.lastID, message: 'Restaurant added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/explore/restaurants/:id', async (req, res) => {
  try {
    await db.deleteExploreRestaurant(Number(req.params.id));
    res.json({ success: true, message: 'Restaurant deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- NEW LUXURY PORTAL ENDPOINTS ---

// Packages
app.get('/api/packages', async (req, res) => {
  try {
    const pkgs = await db.getDbPackages();
    res.json(pkgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/packages', async (req, res) => {
  try {
    const result = await db.insertPackage(req.body);
    res.status(201).json({ id: result.lastID, message: 'Package added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/packages/:id', async (req, res) => {
  try {
    await db.deletePackage(Number(req.params.id));
    res.json({ success: true, message: 'Package deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reviews
app.get('/api/reviews', async (req, res) => {
  try {
    const reviews = await db.getDbReviews();
    res.json(reviews);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const result = await db.insertReview(req.body);
    res.status(201).json({ id: result.lastID, message: 'Review added successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Inquiries
app.get('/api/inquiries', async (req, res) => {
  try {
    const inquiries = await db.getInquiries();
    res.json(inquiries);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/inquiries', async (req, res) => {
  try {
    const result = await db.insertInquiry(req.body);
    res.status(201).json({ id: result.lastID, message: 'Inquiry submitted successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/inquiries/:id', async (req, res) => {
  try {
    await db.deleteInquiry(Number(req.params.id));
    res.json({ success: true, message: 'Inquiry deleted successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// User Authentication Endpoints (NEW)
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, email, avatar } = req.body;
    if (!username || !password || !email) {
      return res.status(400).json({ error: 'Username, password, and email are required.' });
    }
    
    // Check if user already exists
    const existing = await db.getUserByUsername(username);
    if (existing) {
      return res.status(409).json({ error: 'Username is already taken.' });
    }
    
    const randomAvatars = [
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
    ];
    const userAvatar = avatar || randomAvatars[Math.floor(Math.random() * randomAvatars.length)];
    
    await db.insertUser({ username, password, email, avatar: userAvatar });
    res.status(201).json({ message: 'User registered successfully!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    
    const user = await db.getUserByUsername(username);
    if (!user || user.password !== password) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    
    res.json({
      success: true,
      user: {
        username: user.username,
        email: user.email,
        avatar: user.avatar
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Setup HTTP server
const server = http.createServer(app);

// Setup WebSockets
const wss = new WebSocket.Server({ server });

const clientsMap = new Map();

wss.on('connection', (ws) => {
  console.log('New WebSocket client connected');

  ws.on('message', async (messageData) => {
    try {
      const data = JSON.parse(messageData);
      
      if (data.type === 'register') {
        clientsMap.set(data.userId || 'current-user', ws);
        console.log(`Registered user: ${data.userId || 'current-user'}`);
      }
      
      if (data.type === 'chat_message') {
        const { partnerId, text, sender, time } = data;
        await db.insertChat(partnerId, sender, text, time);
        
        ws.send(JSON.stringify({
          type: 'chat_confirm',
          partnerId,
          message: { sender, text, time }
        }));

        const partner = await db.getPartnerById(partnerId);
        if (partner) {
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'typing', partnerId, status: true }));
            }
          }, 1000);

          const history = await db.getChats(partnerId);
          const userMsgCount = history.filter(h => h.sender === 'user').length;
          
          let replyText = "Hey! Let's definitely hook up on some flights and travel options. Message me when you are free!";
          const replies = partner.chatReplies;
          
          if (userMsgCount <= replies.length) {
            replyText = replies[userMsgCount - 1];
          } else {
            const extraReplies = [
              "That sounds like a great itinerary!",
              "Yes, let's keep planning. Have you sorted your tickets yet?",
              "Cool! I will get back to you shortly.",
              "Let's book a guide together, it's safer and cheaper!"
            ];
            replyText = extraReplies[Math.floor(Math.random() * extraReplies.length)];
          }

          const responseDelay = 2500 + Math.random() * 1500;
          setTimeout(async () => {
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            await db.insertChat(partnerId, 'partner', replyText, timeStr);
            
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'typing', partnerId, status: false }));
              ws.send(JSON.stringify({
                type: 'chat_message',
                partnerId,
                message: { sender: 'partner', text: replyText, time: timeStr }
              }));
            }
          }, responseDelay);
        }
      }
    } catch (err) {
      console.error('WebSocket message parsing error:', err.message);
    }
  });

  ws.onclose = () => {
    for (const [userId, socket] of clientsMap.entries()) {
      if (socket === ws) {
        clientsMap.delete(userId);
        break;
      }
    }
    console.log('Client disconnected');
  };
});

// Periodic Price Tick Broadcast (updates every 8 seconds)
setInterval(async () => {
  try {
    const trackers = await db.getTrackers();
    if (trackers.length === 0) return;

    const updatedTrackers = [];

    for (const r of trackers) {
      const historyArr = r.history ? r.history.split(',').map(Number) : [];
      const fluctuationPercent = (Math.random() * 6 - 3) / 100;
      const changeAmount = Math.round(r.currentPrice * fluctuationPercent);
      const newPrice = Math.max(100, r.currentPrice + changeAmount);
      
      historyArr.push(newPrice);
      if (historyArr.length > 10) {
        historyArr.shift();
      }

      const histStr = historyArr.join(',');
      await db.updateTracker(r.id, newPrice, histStr, r.alertEnabled);

      updatedTrackers.push({
        id: r.id,
        origin: r.origin,
        dest: r.dest,
        basePrice: r.basePrice,
        currentPrice: newPrice,
        targetPrice: r.targetPrice,
        history: historyArr,
        alertEnabled: !!r.alertEnabled
      });
    }

    const payload = JSON.stringify({
      type: 'price_updates',
      data: updatedTrackers
    });

    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });

  } catch (err) {
    console.error('Error during periodic tracker tick:', err.message);
  }
}, 8000);

server.listen(port, () => {
  console.log(`HTTP Server running on http://localhost:${port}`);
  console.log(`WS Server running on ws://localhost:${port}`);
});
