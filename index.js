const express = require('express');
const session = require('express-session');
const app = express();

require('dotenv').config();

const FLAG_VALUE = process.env.FLAG_VALUE || "BugCTF{test-flag}";
const SESSION_SECRET = process.env.SESSION_SECRET || "ctf-secret-key";
const PORT = process.env.PORT || 3000;

// Константы для ограничения частоты запросов
// Если засыпать запросами, чаще 50 шт в 1 мин, 
// то появится таймаут в 3 сек
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_MINUTE = 50;
const TIMEOUT_DURATION_MS = 3 * 1000;

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

app.use(express.json());

app.use((req, res, next) => {
  if (!req.session.balance) {
    req.session.balance = {
      USD: 1000.00,
      RUB: 0.00
    };
  }
  
  if (!req.session.requestTimestamps) {
    req.session.requestTimestamps = [];
  }
  next();
});

// Middleware для ограничения частоты запросов
app.use((req, res, next) => {
  const now = Date.now();
  req.session.requestTimestamps = req.session.requestTimestamps.filter(
    timestamp => now - timestamp < RATE_LIMIT_WINDOW_MS
  );

  if (req.session.requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    setTimeout(() => {
      next();
    }, TIMEOUT_DURATION_MS);
  } else {
    req.session.requestTimestamps.push(now);
    next();
  }
});

const exchangeRates = {
  USD_TO_RUB: 81.31
};

function exchangeCurrency(amount, fromCurrency, toCurrency) {
  let convertedAmount = 0.0;

  if (fromCurrency === 'USD' && toCurrency === 'RUB') {
    convertedAmount = amount * exchangeRates.USD_TO_RUB;
  } else if (fromCurrency === 'RUB' && toCurrency === 'USD') {
    convertedAmount = amount / exchangeRates.USD_TO_RUB;
  } else {
    throw new Error('Unsupported currency pair');
  }
  
  return convertedAmount;
}

app.post('/exchange', (req, res) => {
  const { amount, fromCurrency, toCurrency } = req.body;
  
  if (!amount || !fromCurrency || !toCurrency) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (fromCurrency === toCurrency) {
    return res.status(400).json({ error: 'Cannot exchange same currency' });
  }
  
  if (req.session.balance[fromCurrency] < amount) {
    return res.status(400).json({ error: 'Insufficient funds' });
  }

  try {
    const convertedAmount = exchangeCurrency(parseFloat(amount), fromCurrency, toCurrency);
    
    req.session.balance[fromCurrency] -= parseFloat(amount);
    req.session.balance[toCurrency] += convertedAmount;

    res.json({
      message: 'Exchange successful',
      convertedAmount: convertedAmount,
      newBalance: req.session.balance
    });

  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/balance', (req, res) => {
  if(req.session.balance.USD > 1000){
    res.json({
      FLAG: FLAG_VALUE
    });  
  }else{
    res.json(req.session.balance);
  }
});

app.post('/reset', (req, res) => {
  req.session.balance = {
    USD: 1000.00,
    RUB: 0.00
  };

  res.json({ 
    message: 'Balance reset', 
    balance: req.session.balance 
  });
});

app.listen(PORT, () => {
  console.log(`App running on ${PORT} port`);
});