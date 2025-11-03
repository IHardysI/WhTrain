# Backend Environment Setup

## Required Environment Variables

Create a `.env` file in the `back` directory with the following variables:

```env
PORT=3001
SUPABASE_URL=your_supabase_url_here
SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key_here
SUPABASE_SECRET_KEY=your_supabase_secret_key_here
CORS_ORIGIN=http://localhost:3000

# Gmail OAuth - REQUIRED for Gmail features
GMAIL_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=your-client-secret-here
GMAIL_REDIRECT_URI=http://localhost:3001/gmail/callback

# Groq AI - REQUIRED for AI features
GROQ_API_KEY=your_groq_api_key_here
```

## Quick Setup Steps

### 1. Create `.env` file
```powershell
cd back
Copy-Item env.example .env
```

### 2. Get Gmail OAuth Credentials
See `GMAIL_SETUP.md` for detailed instructions.

Quick steps:
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project and enable Gmail API
3. Create OAuth 2.0 credentials
4. Set redirect URI: `http://localhost:3001/gmail/callback`
5. Copy Client ID and Client Secret

### 3. Get Groq API Key
1. Go to [Groq Console](https://console.groq.com/)
2. Sign up (free, no credit card)
3. Create API key
4. Copy the key


### 4. Update `.env` file
Replace the placeholder values with your actual credentials.

### 5. Restart Backend
After updating `.env`, restart the backend server:
```powershell
cd back
bun run dev
```

## Troubleshooting

### Error: "Gmail OAuth credentials are not configured"
- Check that `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REDIRECT_URI` are set in `back/.env`
- Make sure there are no spaces around the `=` sign
- Restart the backend after changing `.env`

### Error: 500 Internal Server Error
- Check backend console for error messages
- Verify all environment variables are set correctly
- Make sure backend server is restarted after `.env` changes

