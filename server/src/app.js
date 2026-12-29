require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'Asterion Nexus API is running' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/exceptions', require('./routes/exceptions'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/specialists', require('./routes/specialists'));
app.use('/api/inspections', require('./routes/inspections'));
app.use('/api/procedures', require('./routes/procedures'));
app.use('/api/users', require('./routes/users'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/audit', require('./routes/audit'));
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));