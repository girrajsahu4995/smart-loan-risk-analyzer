# Smart Loan Risk Analyzer

ML-powered loan default risk assessment web app built with **Vanilla JS**, **Express**, **SQLite**, and a **Decision Tree** model (`ml-cart`).

![Stack](https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JS-blue)
![Stack](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express-green)
![Stack](https://img.shields.io/badge/ML-ml--cart-orange)

## Features

- Multi-step loan application form with validation
- Real-time default probability gauge (0–100%)
- Risk classification: Low / Medium / High
- Feature impact chart (Canvas)
- Actionable improvement suggestions
- Assessment history stored in SQLite
- Dark / light mode toggle

## Project Structure

```
smart-loan-risk-analyzer/
├── server.js              # Express API server
├── package.json
├── README.md
├── .gitignore
├── public/                # Frontend (HTML, CSS, JS)
│   ├── index.html
│   ├── styles.css
│   ├── app.js
│   └── chart.js
├── scripts/
│   ├── generateData.js    # Synthetic dataset generator
│   └── trainModel.js      # ML training script
├── lib/
│   └── mlEngine.js        # Prediction engine
├── database/
│   ├── db.js              # SQLite queries
│   └── schema.sql         # DB schema
└── data/                  # Generated at runtime (gitignored)
    ├── loan_applicants.json
    ├── loan_applicants.csv
    └── model.json
```

## Quick Start

```bash
npm install
npm run setup    # generate data + train model
npm start        # http://localhost:3000
```

## VS Code Live Preview

This app needs the **Express backend** for API calls (`/api/predict`, `/api/history`).

1. Run `npm start` in the terminal
2. Open **http://localhost:3000** in your browser

Live Preview alone will show the UI but **form submit won't work** without the server running.

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/predict` | Run risk assessment |
| GET | `/api/history` | Recent assessments |

## License

MIT
