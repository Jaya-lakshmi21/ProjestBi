# Google Maps API Setup Guide

## Quick Setup Steps

### 1. Get Your Google Maps API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** > **Library**
4. Search for **"Maps JavaScript API"**
5. Click **Enable**
6. Go to **APIs & Services** > **Credentials**
7. Click **Create Credentials** > **API Key**
8. Copy your API key

### 2. Configure the API Key

1. Create a `.env` file in the `AdminModule_Frontend` directory (if it doesn't exist)
2. Add the following line to your `.env` file:

```
VITE_GOOGLE_MAPS_API_KEY=your_actual_api_key_here
```

Replace `your_actual_api_key_here` with the API key you copied from Google Cloud Console.

### 3. Restart Your Development Server

After adding the API key, restart your development server:

```bash
npm run dev
# or
yarn dev
```

### 4. (Optional) Restrict Your API Key

For security, it's recommended to restrict your API key:

1. Go to **APIs & Services** > **Credentials** in Google Cloud Console
2. Click on your API key
3. Under **Application restrictions**, select **HTTP referrers (web sites)**
4. Add your domain (e.g., `localhost:5173/*` for development)
5. Under **API restrictions**, select **Restrict key**
6. Choose **Maps JavaScript API**
7. Click **Save**

## Troubleshooting

### Map Not Showing?

1. **Check if the API key is set:**
   - Verify your `.env` file exists in `AdminModule_Frontend` directory
   - Make sure the variable name is exactly: `VITE_GOOGLE_MAPS_API_KEY`
   - Restart your dev server after adding the key

2. **Check browser console:**
   - Open browser DevTools (F12)
   - Look for any error messages related to Google Maps

3. **Verify API is enabled:**
   - Go to Google Cloud Console
   - Ensure "Maps JavaScript API" is enabled for your project

4. **Check API key restrictions:**
   - If you restricted the key, make sure your domain is allowed
   - For local development, add `localhost:*` to allowed referrers

## Cost Information

Google Maps JavaScript API offers a free tier:
- **$200 free credit per month**
- First 28,000 map loads per month are free
- After that, $7 per 1,000 additional loads

For most development and small applications, this is sufficient.

## Support

If you continue to have issues:
1. Check the browser console for specific error messages
2. Verify your API key is valid in Google Cloud Console
3. Ensure billing is enabled (required even for free tier)

