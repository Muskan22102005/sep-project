# OAuth Authentication Setup Guide

This guide will walk you through setting up OAuth authentication for Google, Apple, Microsoft (Azure AD), and Phone authentication for your Cattle Breed Identification application.

## Prerequisites

1. Copy the environment template:
   ```bash
   cd frontend
   cp .env.local.example .env.local
   ```

2. Generate a secure NextAuth secret:
   ```bash
   openssl rand -base64 32
   ```
   Add this to `NEXTAUTH_SECRET` in your `.env.local` file.

---

## 1. Google OAuth Setup

### Step 1: Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API

### Step 2: Create OAuth Credentials
1. Navigate to **APIs & Services > Credentials**
2. Click **Create Credentials > OAuth 2.0 Client ID**
3. Configure consent screen if prompted:
   - User Type: External
   - Add app name, email, and domain
4. Application type: **Web application**
5. Add Authorized redirect URIs:
   ```
   http://localhost:3010/api/auth/callback/google
   https://yourdomain.com/api/auth/callback/google
   ```
6. Save and copy your **Client ID** and **Client Secret**

### Step 3: Update Environment Variables
```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
```

---

## 2. Apple OAuth Setup

### Step 1: Apple Developer Account
1. Go to [Apple Developer Portal](https://developer.apple.com/account/)
2. Navigate to **Certificates, Identifiers & Profiles**

### Step 2: Create App ID
1. Click **Identifiers > +**
2. Select **App IDs** and click Continue
3. Register an App ID with Sign in with Apple capability

### Step 3: Create Service ID
1. Click **Identifiers > +**
2. Select **Services IDs** and click Continue
3. Enter identifier (e.g., `com.yourcompany.breedid.web`)
4. Enable **Sign in with Apple**
5. Configure domains and return URLs:
   - Domain: `localhost` (for dev) or `yourdomain.com`
   - Return URLs: 
     ```
     http://localhost:3010/api/auth/callback/apple
     https://yourdomain.com/api/auth/callback/apple
     ```

### Step 4: Create Private Key
1. Go to **Keys > +**
2. Enable **Sign in with Apple**
3. Configure with your App ID
4. Download the `.p8` key file (save securely!)

### Step 5: Generate Client Secret
Apple requires a JWT token as the client secret. You'll need to generate this using:
- Team ID (from membership page)
- Service ID (from step 3)
- Key ID (from step 4)
- Private Key (`.p8` file)

Use a tool or script to generate the JWT. Example Node.js script:
```javascript
const jwt = require('jsonwebtoken');
const fs = require('fs');

const privateKey = fs.readFileSync('AuthKey_XXXXXXXXXX.p8');
const token = jwt.sign({}, privateKey, {
  algorithm: 'ES256',
  expiresIn: '180d',
  audience: 'https://appleid.apple.com',
  issuer: 'YOUR_TEAM_ID',
  subject: 'com.yourcompany.breedid.web', // Your Service ID
  keyid: 'YOUR_KEY_ID'
});

console.log('Apple Client Secret:', token);
```

### Step 6: Update Environment Variables
```env
APPLE_ID=com.yourcompany.breedid.web
APPLE_SECRET=your-generated-jwt-token
```

---

## 3. Microsoft Azure AD OAuth Setup

### Step 1: Access Azure Portal
1. Go to [Azure Portal](https://portal.azure.com/)
2. Navigate to **Azure Active Directory**

### Step 2: Register Application
1. Click **App registrations > New registration**
2. Enter application name: "Cattle Breed Identifier"
3. Supported account types: Choose based on your needs
   - **Single tenant**: Only your organization
   - **Multitenant**: Any Azure AD organization
   - **Personal Microsoft accounts**: Include personal accounts
4. Redirect URI:
   - Platform: **Web**
   - URI: `http://localhost:3010/api/auth/callback/azure-ad`
5. Click **Register**

### Step 3: Get Application IDs
1. From the app overview page, copy:
   - **Application (client) ID**
   - **Directory (tenant) ID**

### Step 4: Create Client Secret
1. Go to **Certificates & secrets**
2. Click **New client secret**
3. Add description and expiration period
4. Copy the **Value** (this is your client secret - save it now!)

### Step 5: Add Additional Redirect URIs
1. Go to **Authentication**
2. Add redirect URIs:
   ```
   http://localhost:3010/api/auth/callback/azure-ad
   https://yourdomain.com/api/auth/callback/azure-ad
   ```
3. Enable **ID tokens** under Implicit grant

### Step 6: Update Environment Variables
```env
AZURE_AD_CLIENT_ID=your-application-client-id
AZURE_AD_CLIENT_SECRET=your-client-secret-value
AZURE_AD_TENANT_ID=your-directory-tenant-id
```

---

## 4. Phone Authentication Setup (via Twilio)

### Step 1: Create Twilio Account
1. Go to [Twilio Console](https://console.twilio.com/)
2. Sign up for a free account (includes trial credits)
3. Complete phone verification

### Step 2: Get a Phone Number
1. Navigate to **Phone Numbers > Manage > Buy a number**
2. Select a number with SMS capabilities
3. Purchase the number

### Step 3: Get API Credentials
1. Go to **Console Dashboard**
2. Copy your **Account SID** and **Auth Token**
3. Note your **Twilio Phone Number**

### Step 4: Update Environment Variables
```env
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

### Step 5: Backend Setup (Optional)
You'll need backend endpoints for:
- `POST /auth/send-otp` - Send verification code
- `POST /auth/verify-phone` - Verify code

---

## 5. Alternative: Firebase Phone Auth

If you prefer Firebase over Twilio:

### Setup Steps
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create or select a project
3. Enable **Authentication > Sign-in method > Phone**
4. Get your credentials from **Project Settings**

### Environment Variables
```env
FIREBASE_API_KEY=your-api-key
FIREBASE_PROJECT_ID=your-project-id
```

---

## Testing Your Setup

### 1. Start the Application
```bash
# Terminal 1 - Backend
cd backend
python app.py

# Terminal 2 - Frontend
cd frontend
npm run dev
```

### 2. Access Login Page
Navigate to: `http://localhost:3010/login`

### 3. Test Each Provider
- Click "Continue with Google"
- Click "Continue with Apple"
- Click "Continue with Microsoft"
- Click "Continue with Phone" (if configured)

---

## Production Checklist

Before deploying to production:

- [ ] Update all redirect URIs to production domain
- [ ] Generate strong `NEXTAUTH_SECRET`
- [ ] Enable HTTPS for production
- [ ] Set `NEXTAUTH_URL` to production URL
- [ ] Review OAuth consent screens
- [ ] Enable production mode in provider consoles
- [ ] Set up proper error logging
- [ ] Test all authentication flows
- [ ] Implement rate limiting for phone auth
- [ ] Add terms of service and privacy policy links

---

## Troubleshooting

### Google OAuth Issues
- **Error: redirect_uri_mismatch**
  - Verify redirect URI exactly matches in Google Console
  - Check for trailing slashes and protocol (http vs https)

### Apple OAuth Issues
- **Invalid client**
  - Regenerate JWT token (they expire)
  - Verify Service ID matches exactly

### Microsoft Issues
- **AADSTS50011: Reply URL mismatch**
  - Add redirect URI in Azure portal
  - Ensure correct format

### Phone Auth Issues
- **Twilio quota exceeded**
  - Upgrade account (trial has limits)
  - Check Twilio console for errors

---

## Security Best Practices

1. **Never commit** `.env.local` to version control
2. **Rotate secrets** regularly in production
3. **Use HTTPS** in production
4. **Implement rate limiting** on auth endpoints
5. **Enable 2FA** for provider admin
