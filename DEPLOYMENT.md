# InfluAI - Vercel Deployment Guide

## 🚀 Quick Deployment Steps

### 1. Prerequisites
- Vercel account (https://vercel.com)
- GitHub repository (optional but recommended)
- Your API keys ready

### 2. Deploy to Vercel

#### Option A: Deploy from GitHub (Recommended)
1. Push your code to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit - InfluAI platform ready for deployment"
   git branch -M main
   git remote add origin https://github.com/yourusername/influai-platform.git
   git push -u origin main
   ```

2. Connect to Vercel:
   - Go to https://vercel.com
   - Click "New Project"
   - Import your GitHub repository
   - Vercel will auto-detect it's a Vite project

#### Option B: Deploy with Vercel CLI
1. Install Vercel CLI:
   ```bash
   npm i -g vercel
   ```

2. Deploy:
   ```bash
   vercel
   ```

### 3. Environment Variables Setup

In your Vercel dashboard, add these environment variables:

#### Required Variables:
```env
VITE_SUPABASE_URL=https://tvngfzohqgfziebhnoxa.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2bmdmem9ocWdmemllYmhub3hhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MDU3MzUsImV4cCI6MjA2OTk4MTczNX0.jJknKgXcERus29_XTaVciNZUsc032lUz_Fs9VkoKjyI

# Replace with your actual API keys
VITE_OPENAI_API_KEY=your-openai-api-key-here
VITE_ELEVENLABS_API_KEY=your-elevenlabs-api-key-here
VITE_REPLICATE_API_KEY=your-gemini-api-key-here

# Optional
VITE_RUNWAYML_API_KEY=your-runwayml-api-key-here
```

#### How to add environment variables in Vercel:
1. Go to your project dashboard
2. Click "Settings" tab
3. Click "Environment Variables"
4. Add each variable with name and value
5. Make sure to select all environments (Production, Preview, Development)

### 4. Domain Setup (Optional)

#### Custom Domain:
1. In Vercel dashboard, go to "Settings" > "Domains"
2. Add your custom domain (e.g., `influai.com`)
3. Follow DNS configuration instructions
4. SSL certificate will be auto-generated

#### Vercel Subdomain:
- Your app will automatically get a URL like: `influai-platform.vercel.app`
- You can customize this in project settings

### 5. Build Configuration

The project is already configured with:
- ✅ `vercel.json` for routing and headers
- ✅ Vite build configuration
- ✅ Environment variables setup
- ✅ SPA routing for React Router

### 6. Post-Deployment Checklist

After deployment:
1. ✅ Visit your deployed URL
2. ✅ Test the API Test panel to verify all integrations work
3. ✅ Create a test account and persona
4. ✅ Generate test content (image, voice, video)
5. ✅ Check that content saves to library properly

### 7. Monitoring & Analytics

Vercel provides built-in:
- ✅ **Analytics** - Page views, performance metrics
- ✅ **Speed Insights** - Core Web Vitals
- ✅ **Function Logs** - Server-side logs
- ✅ **Real-time monitoring** - Error tracking

### 8. Continuous Deployment

Once connected to GitHub:
- ✅ **Auto-deploys** on every push to main branch
- ✅ **Preview deployments** for pull requests
- ✅ **Rollback capability** to previous versions

## 🔧 Troubleshooting

### Common Issues:

#### Build Fails:
- Check Node.js version (use Node 18+ recommended)
- Verify all dependencies are in package.json
- Check for TypeScript errors

#### Environment Variables Not Working:
- Make sure variable names start with `VITE_`
- Redeploy after adding environment variables
- Check variable names match exactly

#### API Errors:
- Use the built-in API Test panel to diagnose
- Check CORS settings for your APIs
- Verify API keys are correct in Vercel dashboard

#### Loading Issues:
- The app includes a debug screen to diagnose loading problems
- Check browser console for errors
- Verify Supabase connection

## 🎯 Expected URLs After Deployment

- **Production**: `https://your-project-name.vercel.app`
- **Custom Domain**: `https://yourdomain.com` (if configured)

## 🚀 Performance Optimizations

The app is already optimized for Vercel with:
- ✅ **Static Site Generation** ready
- ✅ **Code Splitting** with dynamic imports
- ✅ **Asset Optimization** via Vite
- ✅ **CDN Distribution** via Vercel Edge Network

Your InfluAI platform is now ready for production deployment! 🎉