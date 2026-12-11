const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = express();
const PORT = process.env.PORT || 5000;
const AUTH_SECRET = process.env.AUTH_SECRET || 'dev-secret-key-change-in-env';

app.use(cors());
app.use(express.json());

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  if (derived.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(derived, keyBuffer);
}

function createToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${signature}`;
}

function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  if (parsed.exp && Date.now() > parsed.exp) return null;
  return parsed;
}

function validatePlantInput(body) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Plant name is required and must be at least 2 characters.');
  }
  if (!body.scientificName || typeof body.scientificName !== 'string' || body.scientificName.trim().length < 2) {
    errors.push('Scientific name is required and must be at least 2 characters.');
  }
  if (body.heightInches !== undefined && body.heightInches !== '') {
    const num = Number(body.heightInches);
    if (Number.isNaN(num) || num <= 0) {
      errors.push('Height must be a positive number.');
    }
  }
  return errors;
}

let mongoServer;
let Plant;
let User;
const revokedTokens = new Set();

async function startServer() {
  try {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    console.log('Connected to In-Memory MongoDB successfully!');

    const noteSchema = new mongoose.Schema(
      {
        author: { type: String, default: 'Guest', trim: true },
        text: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now }
      },
      { _id: true }
    );

    const plantSchema = new mongoose.Schema({
      name: { type: String, required: true, trim: true },
      scientificName: { type: String, required: true, trim: true },
      sunlight: { type: String, trim: true },
      soil: { type: String, trim: true },
      heightInches: Number,
      bloomSeason: { type: String, trim: true },
      notes: { type: [noteSchema], default: [] }
    });

    const userSchema = new mongoose.Schema({
      username: { type: String, required: true, unique: true, trim: true, lowercase: true },
      passwordHash: { type: String, required: true },
      role: { type: String, default: 'user', enum: ['user', 'admin'] }
    });

    Plant = mongoose.model('Plant', plantSchema);
    User = mongoose.model('User', userSchema);

    const plantCount = await Plant.countDocuments();
    if (plantCount === 0) {
      await Plant.insertMany([
        {
          name: 'Purple Coneflower',
          scientificName: 'Echinacea purpurea',
          sunlight: 'Full Sun',
          soil: 'Loam',
          heightInches: 36,
          bloomSeason: 'Summer',
          notes: [{ author: 'Field Log', text: 'Attracts butterflies and goldfinches in mid-summer.' }]
        },
        {
          name: 'Butterfly Weed',
          scientificName: 'Asclepias tuberosa',
          sunlight: 'Full Sun',
          soil: 'Sand',
          heightInches: 24,
          bloomSeason: 'Summer',
          notes: [{ author: 'Field Log', text: 'Prefers well-drained soil; deep taproot once established.' }]
        },
        {
          name: 'Wild Bergamot',
          scientificName: 'Monarda fistulosa',
          sunlight: 'Part Shade',
          soil: 'Clay',
          heightInches: 30,
          bloomSeason: 'Summer',
          notes: []
        }
      ]);
    }

    const userCount = await User.countDocuments();
    if (userCount === 0) {
      await User.create({
        username: 'gardener',
        passwordHash: hashPassword('PlantPass123!'),
        role: 'user'
      });
    }

    const requireAuth = (req, res, next) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      if (!token || revokedTokens.has(token)) {
        return res.status(401).json({ error: 'Authentication required. Please log in.' });
      }
      const decoded = verifyToken(token);
      if (!decoded) {
        return res.status(401).json({ error: 'Invalid or expired session token.' });
      }
      req.user = decoded;
      req.token = token;
      next();
    };

    // Auth routes
    app.post('/api/auth/register', async (req, res) => {
      try {
        const { username, password } = req.body;
        const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
        if (!cleanUsername || cleanUsername.length < 3) {
          return res.status(400).json({ error: 'Username must be at least 3 characters long.' });
        }
        if (typeof password !== 'string' || password.length < 6) {
          return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        }
        const existing = await User.findOne({ username: cleanUsername });
        if (existing) {
          return res.status(409).json({ error: 'Username already exists.' });
        }
        const user = await User.create({
          username: cleanUsername,
          passwordHash: hashPassword(password),
          role: 'user'
        });
        const token = createToken({
          id: user._id.toString(),
          username: user.username,
          role: user.role,
          exp: Date.now() + 1000 * 60 * 60 * 24
        });
        res.status(201).json({
          message: 'Registration successful.',
          token,
          user: { username: user.username, role: user.role }
        });
      } catch (err) {
        res.status(500).json({ error: 'Failed to register user.' });
      }
    });

    app.post('/api/auth/login', async (req, res) => {
      try {
        const { username, password } = req.body;
        const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
        if (!cleanUsername || typeof password !== 'string' || !password) {
          return res.status(400).json({ error: 'Username and password are required.' });
        }
        const user = await User.findOne({ username: cleanUsername });
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return res.status(401).json({ error: 'Invalid username or password.' });
        }
        const token = createToken({
          id: user._id.toString(),
          username: user.username,
          role: user.role,
          exp: Date.now() + 1000 * 60 * 60 * 24
        });
        res.json({
          message: 'Login successful.',
          token,
          user: { username: user.username, role: user.role }
        });
      } catch (err) {
        res.status(500).json({ error: 'Login failed.' });
      }
    });

    app.post('/api/auth/logout', requireAuth, (req, res) => {
      revokedTokens.add(req.token);
      res.json({ message: 'Logged out successfully.' });
    });

    // Plant routes (supporting both /plants and /api/plants)
    app.get(['/plants', '/api/plants'], async (req, res) => {
      try {
        const plants = await Plant.find({});
        res.json(plants);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });

    app.post(['/plants', '/api/plants'], requireAuth, async (req, res) => {
      const validationErrors = validatePlantInput(req.body);
      if (validationErrors.length > 0) {
        return res.status(400).json({ error: validationErrors.join(' ') });
      }
      try {
        const payload = {
          name: req.body.name.trim(),
          scientificName: req.body.scientificName.trim(),
          sunlight: req.body.sunlight ? req.body.sunlight.trim() : '',
          soil: req.body.soil ? req.body.soil.trim() : '',
          heightInches: req.body.heightInches !== '' && req.body.heightInches !== undefined
            ? Number(req.body.heightInches)
            : undefined,
          bloomSeason: req.body.bloomSeason ? req.body.bloomSeason.trim() : '',
          notes: []
        };
        const savedPlant = await Plant.create(payload);
        res.status(201).json(savedPlant);
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    app.put(['/plants/:id', '/api/plants/:id'], requireAuth, async (req, res) => {
      const validationErrors = validatePlantInput(req.body);
      if (validationErrors.length > 0) {
        return res.status(400).json({ error: validationErrors.join(' ') });
      }
      try {
        const updatedPlant = await Plant.findByIdAndUpdate(
          req.params.id,
          {
            name: req.body.name.trim(),
            scientificName: req.body.scientificName.trim(),
            sunlight: req.body.sunlight ? req.body.sunlight.trim() : '',
            soil: req.body.soil ? req.body.soil.trim() : '',
            heightInches: req.body.heightInches !== '' && req.body.heightInches !== undefined
              ? Number(req.body.heightInches)
              : undefined,
            bloomSeason: req.body.bloomSeason ? req.body.bloomSeason.trim() : ''
          },
          { new: true, runValidators: true }
        );
        if (!updatedPlant) return res.status(404).json({ message: 'Plant not found' });
        res.json(updatedPlant);
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    app.delete(['/plants/:id', '/api/plants/:id'], requireAuth, async (req, res) => {
      try {
        const deletedPlant = await Plant.findByIdAndDelete(req.params.id);
        if (!deletedPlant) return res.status(404).json({ message: 'Plant not found' });
        res.json(deletedPlant);
      } catch (err) {
        res.status(400).json({ error: err.message });
      }
    });

    // Care / Field Notes routes per plant
    app.get(['/plants/:id/notes', '/api/plants/:id/notes'], async (req, res) => {
      try {
        const plant = await Plant.findById(req.params.id);
        if (!plant) return res.status(404).json({ error: 'Plant not found' });
        res.json(plant.notes || []);
      } catch (err) {
        res.status(400).json({ error: 'Invalid plant ID' });
      }
    });

    app.post(['/plants/:id/notes', '/api/plants/:id/notes'], async (req, res) => {
      try {
        const { author, text } = req.body;
        if (!text || typeof text !== 'string' || text.trim().length < 2) {
          return res.status(400).json({ error: 'Note text must be at least 2 characters.' });
        }
        const plant = await Plant.findById(req.params.id);
        if (!plant) return res.status(404).json({ error: 'Plant not found' });

        plant.notes.push({
          author: author && typeof author === 'string' && author.trim() ? author.trim() : 'Gardener',
          text: text.trim()
        });
        await plant.save();
        res.status(201).json(plant.notes);
      } catch (err) {
        res.status(400).json({ error: 'Could not save note.' });
      }
    });

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Server startup error:', err);
  }
}

startServer();