require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const storeRoutes = require('./routes/stores');
const carRoutes = require('./routes/cars');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/stores', storeRoutes);
app.use('/api/cars', carRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API AutoShopping rodando na porta ${PORT}`));