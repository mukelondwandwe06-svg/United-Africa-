# 🚀 UNITED AFRICA - DEPLOY TO VERCEL NOW

## ⚡ QUICK START (5 MINUTES)

### PROJECT INFO
- **Project Name**: `united-africa`
- **Vercel URL**: `https://united-africa.vercel.app`
- **Stack**: Node.js + Express + Supabase + WebRTC
- **Database**: PostgreSQL (Supabase)

---

## 📋 STEP 1: Get Your Credentials

### A. Supabase Credentials
1. Go to https://supabase.com/dashboard
2. Select your project (or create new)
3. Go to **Settings → API**
4. Copy:
   - **SUPABASE_URL**: `https://yxqxlmkpqhwxdlrlvqqy.supabase.co`
   - **SUPABASE_SERVICE_KEY**: Look for "Service Role" key (⚠️ NOT anon key!)

### B. Gmail App Password (for emails)
1. Go to https://myaccount.google.com/security
2. Enable 2-Step Verification (if needed)
3. Click **App passwords** (bottom of page)
4. Select "Mail" + "Windows Computer"
5. Google gives you 16-char password → Copy it

### C. Generate JWT Secret
```bash
# Run this in terminal:
openssl rand -hex 32

# Or just use this random one (change in production):
a7f3c9b2e1d4f6a8c5e2b7d4f1a3c6e9
```

### D. Your TURN Credentials (From Screenshot)
```
TURN_USERNAME=2d3e52f48e8b922271c3be03
TURN_PASSWORD=hPpKD2XMmpa+fkOi
```

---

## 🔑 STEP 2: Copy Environment Variables

**Go to Vercel → Your Project → Settings → Environment Variables**

Add these EXACTLY (replace placeholders):

```
Name: SUPABASE_URL
Value: https://yxqxlmkpqhwxdlrlvqqy.supabase.co
[Add]

Name: SUPABASE_SERVICE_KEY
Value: (Paste from Supabase Settings → API → Service Role)
[Add]

Name: JWT_SECRET
Value: a7f3c9b2e1d4f6a8c5e2b7d4f1a3c6e9
[Add]

Name: SMTP_USER
Value: your-email@gmail.com
[Add]

Name: SMTP_PASS
Value: (16-char from Gmail App Passwords)
[Add]

Name: TURN_SERVER
Value: turn:turnserver.mukelo-roomtone.metered.live:3478
[Add]

Name: TURN_USERNAME
Value: 2d3e52f48e8b922271c3be03
[Add]

Name: TURN_PASSWORD
Value: hPpKD2XMmpa+fkOi
[Add]

Name: TURN_PORT
Value: 3478
[Add]

Name: APP_URL
Value: https://united-africa.vercel.app
[Add]

Name: FRONTEND_URL
Value: https://united-africa.vercel.app
[Add]

Name: NODE_ENV
Value: production
[Add]

Name: PORT
Value: 3000
[Add]
```

---

## 🔗 STEP 3: Upload to Vercel

### Option A: GitHub (Recommended)

```bash
# 1. Create GitHub repo
git init
git add .
git commit -m "United Africa - Initial Deploy"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/united-africa.git
git push -u origin main

# 2. Go to https://vercel.com
# 3. Click "New Project"
# 4. Select your GitHub repo
# 5. Click "Import"
# 6. Skip build settings
# 7. Add environment variables (from STEP 2)
# 8. Click "Deploy"
```

### Option B: Vercel CLI

```bash
# 1. Install Vercel CLI
npm install -g vercel

# 2. Login
vercel login

# 3. Deploy
vercel --prod

# 4. Follow prompts:
#    - Link to existing project? → No (unless you have one)
#    - Project name? → united-africa
#    - Directory containing code? → . (current)
# 5. After deploy, go to Vercel dashboard
# 6. Add environment variables from STEP 2
```

---

## ✅ STEP 4: Set Up Database

1. Open Supabase dashboard → SQL Editor
2. Copy **entire contents** of `supabase-migration.sql`
3. Paste into SQL Editor
4. Click "Run"
5. ✅ Database ready!

---

## 🧪 STEP 5: Test Everything

| Test | URL | What to Check |
|------|-----|---|
| Landing | `https://united-africa.vercel.app` | Shows home page |
| Sign Up | `/auth.html` | Can create account |
| Email | Your inbox | Verification email arrives |
| App | `/app.html` | Can join/create room |
| Contacts | `/contacts.html` | Can save contacts & ideas |

---

## 📦 Files Included

### Frontend (HTML)
- `index.html` - Landing page
- `auth.html` - Sign up / Login
- `app.html` - Main video app
- `contacts.html` - Contacts, plans, reminders

### Backend (Node.js)
- `server.js` - All API endpoints (45+ routes)
- `package.json` - Dependencies
- `.env.example` - Environment template

### Database
- `supabase-migration.sql` - Full schema with RLS policies

### Config
- `vercel.json` - Vercel settings
- `.gitignore` - Git ignore rules

### Documentation
- `DEPLOYMENT.md` - Full deployment guide
- `QUICKSTART.md` - API reference
- `README.md` - Project overview

---

## 🔒 Security Checklist

Before going live:

- [ ] All env vars in Vercel (NOT in code)
- [ ] JWT_SECRET is long & random
- [ ] Using SERVICE_ROLE key (not anon)
- [ ] Gmail 2FA enabled + app password used
- [ ] TURN credentials secure
- [ ] Database RLS enabled
- [ ] No secrets in .git history

```bash
# Check no secrets in git:
git log --all --diff-filter=D --summary | grep delete
```

---

## 🆘 Troubleshooting

### "Cannot find module 'express'"
```bash
# Install dependencies locally first
npm install
```

### "SUPABASE_URL not found"
✅ You added it to Vercel dashboard? (not .env file)
✅ Did you redeploy after adding env vars?

### "Email not sending"
✅ Using Gmail 16-char app password? (not your password)
✅ Gmail 2FA enabled?
✅ SMTP_USER matches your Gmail?

### "WebRTC not connecting"
✅ TURN credentials correct?
✅ Port 3478 not blocked?
✅ Both sides using same TURN server?

---

## 📊 What You Get

✅ **Video Matching** - Peer-to-peer video rooms  
✅ **Activity Based** - Match by studying/working/coding  
✅ **Saved Contacts** - Keep connections from past sessions  
✅ **Plans & Ideas** - Create, organize, collaborate  
✅ **Reminders** - Never forget your plans  
✅ **Session History** - Track all your sessions  
✅ **Feedback System** - Rate and review sessions  
✅ **Text Chat** - Integrated messaging  
✅ **User Agreements** - Terms & privacy policies  

---

## 🎯 Next Steps After Deploy

1. ✅ Test all features
2. ✅ Create your first account
3. ✅ Invite friends to test
4. ✅ Set up custom domain (optional)
5. ✅ Monitor in Vercel dashboard

---

## 📞 Support Resources

- Vercel Docs: https://vercel.com/docs
- Supabase Docs: https://supabase.com/docs
- Express Docs: https://expressjs.com
- WebRTC Guide: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API

---

## 💡 Pro Tips

**Scaling to Production:**
1. Add custom domain in Vercel
2. Enable auto-scaling in Vercel
3. Set up database backups in Supabase
4. Monitor logs in Vercel dashboard
5. Use Supabase's native caching

**Monetization Ideas:**
- Premium features (screen sharing, recording)
- Pro subscriptions ($5-10/month)
- Partner with educational platforms
- Enterprise API access

---

**You're ready! Start with Option A (GitHub) for easiest setup. 🚀**

Any questions? Check DEPLOYMENT.md for detailed steps.
