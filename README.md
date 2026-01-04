# Twinkling Watermelon - Crop Yield Prediction

A modern web application for predicting crop yields based on climate data using AI.

## Features

- **Predictor Interface**: Input farm details (location, crop type, soil type, rainfall) and get AI-powered yield predictions
- **My Fields**: Track and manage your saved field predictions with persistent storage
- **Image Upload**: Upload crop/field photos for enhanced analysis
- **AI Integration**: Powered by Gemini API
- **Backend API**: Express server for saving and retrieving field data
- **Modern UI**: Dark theme with green accents, responsive design

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory:
```
# Gemini API Key (required)
# Get your API key from: https://makersuite.google.com/app/apikey
VITE_GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Backend server port (default: 5001)
PORT=5001
```

3. Start the development servers (both frontend and backend):
```bash
npm run dev
```

This will start:
- Frontend (Vite) on `http://localhost:3000`
- Backend (Express) on `http://localhost:5000`

4. Open your browser to `http://localhost:3000`

## Tech Stack

### Frontend
- React 18
- Vite
- Tailwind CSS
- Lucide React (icons)

### Backend
- Express.js
- Node.js
- JSON file storage (in `server/data/fields.json`)

## Project Structure

```
├── server/
│   ├── index.js          # Express backend server
│   └── data/
│       └── fields.json   # Saved fields data (auto-created)
├── src/
│   ├── components/
│   │   ├── Header.jsx
│   │   ├── Predictor.jsx
│   │   ├── MyFields.jsx
│   │   ├── Results.jsx
│   │   └── ImageUpload.jsx
│   ├── services/
│   │   ├── api.js        # AI prediction API
│   │   └── fieldsApi.js  # Backend API for fields
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
└── package.json
```

## API Endpoints

The backend provides the following REST API endpoints:

- `GET /api/fields` - Get all saved fields
- `GET /api/fields/:id` - Get a specific field by ID
- `POST /api/fields` - Create a new field
- `PUT /api/fields/:id` - Update an existing field
- `DELETE /api/fields/:id` - Delete a field
- `GET /api/health` - Health check endpoint

## Usage

1. **Get Predictions**: Fill in all fields (location, crop type, soil type, and expected rainfall), then click "Get Prediction"
2. **Save Fields**: After getting a prediction, click "Save Field" to save it to the backend
3. **View Fields**: Navigate to "My Fields" to see all your saved predictions
4. **Manage Fields**: Delete fields directly from the My Fields page

## Development

- Frontend runs on port 3000 (Vite dev server)
- Backend runs on port 5000 (Express server)
- Vite proxy automatically forwards `/api/*` requests to the backend

