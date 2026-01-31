# Google OAuth Setup Guide

## Quick Setup (5 minutes)

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable **Google+ API** (or **Google Identity Services**)

### Step 2: Create OAuth Credentials

1. Navigate to **APIs & Services > Credentials**
2. Click **Create Credentials > OAuth 2.0 Client ID**

3. **Configure OAuth Consent Screen** (if prompted):
   - User Type: **External**
   - App name: `Cattle Breed Identifier`
   - User support email: Your email
   - Developer contact: Your email
   - Click **Save and Continue**
   - Skip the Scopes section (just click **Save and Continue**)
   - Add test users if needed
   - Click **Save and Continue**

4. **Create OAuth Client**:
   - Application type: **Web application**
   - Name: `Cattle Breed Identifier Web`
   
5. **Add Authorized redirect URIs**:
   ```
   http://localhost:3010/api/auth/callback/google
   ```
   
   For production, also add:
   ```
   https://yourdomain.com/api/auth/callback/google
   ```

6. Click **Create**
7. Copy your **Client ID** and **Client Secret**

### Step 3: Configure Environment Variables

1. Copy the environment template:
   ```bash
   cd frontend
   cp .env.local.example .env.local
   ```

2. Generate a NextAuth secret:
   ```bash
   openssl rand -base64 32
   ```
   
   Or use an online generator: https://generate-secret.vercel.app/32

3. Edit `.env.local` and add your credentials:
   ```env
   NEXTAUTH_URL=http://localhost:3010
   NEXTAUTH_SECRET=paste-your-generated-secret-here
   
   NEXT_PUBLIC_API_BASE=http://127.0.0.1:5000
   NEXT_PUBLIC_API_URL=http://127.0.0.1:5000
   
   GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret-here
   ```

### Step 4: Restart Frontend Server

```bash
# Stop the current server (Ctrl+C in the terminal)
# Then restart:
npm run dev
```

### Step 5: Test Google Login

1. Go to http://localhost:3010/login
2. Click **"Continue with Google"**
3. Sign in with your Google account
4. You should be redirected back to the app

## Troubleshooting

### "redirect_uri_mismatch" Error
- Verify the redirect URI in Google Console exactly matches: `http://localhost:3010/api/auth/callback/google`
- Check for trailing slashes (should NOT have one)
- Ensure http (not https) for localhost

### Google Button Not Showing
- Check that `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set in `.env.local`
- Restart the frontend server after changing `.env.local`
- Check the browser console for errors

### "Invalid client" Error
- Verify your Client ID and Client Secret are correct
- Make sure there are no extra spaces when copying

## Production Setup

Before deploying to production:

1. **Update redirect URI** in Google Console:
   ```
   https://yourdomain.com/api/auth/callback/google
   ```

2. **Update environment variables**:
   ```env
   NEXTAUTH_URL=https://yourdomain.com
   NEXTAUTH_SECRET=use-a-strong-secret-different-from-dev
   ```

3. **Publish OAuth consent screen**:
   - Go to OAuth consent screen in Google Console
   - Click "Publish App"
   - Submit for verification if needed

4. **Enable HTTPS** on your domain

## Security Notes

- Never commit `.env.local` to version control
- Use different secrets for development and production
- Regenerate secrets periodically
- Enable 2FA on your Google Cloud account
