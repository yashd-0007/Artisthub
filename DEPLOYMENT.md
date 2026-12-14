# ArtistHub Deployment & Production Guide

This guide covers deployment instructions for frontend, backend, and MongoDB Atlas.

---

## 1. Database: MongoDB Atlas Setup
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Network Access**, whitelist your deployment IP addresses (or `0.0.0.0/0` with secure credentials).
3. Under **Database Access**, create a user with read/write privileges.
4. Copy your connection string:
   ```text
   mongodb+srv://<db_user>:<db_password>@cluster0.artisthub.mongodb.net/artisthub_db?retryWrites=true&w=majority
   ```

---

## 2. Backend Deployment (Render / Railway)

### On Render.com:
1. Create a new **Web Service** linked to your repository.
2. Set **Root Directory** to `backend`.
3. Set **Runtime** to `Python 3`.
4. Set **Build Command**:
   ```bash
   pip install -r requirements.txt
   ```
5. Set **Start Command**:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```
6. Add Environment Variables:
   - `MONGODB_URL`: Your MongoDB Atlas URI
   - `DATABASE_NAME`: `artisthub_db`
   - `JWT_SECRET`: Random 64-character secret
   - `CLOUDINARY_CLOUD_NAME`: (Optional for cloud media)
   - `CLOUDINARY_API_KEY`: (Optional)
   - `CLOUDINARY_API_SECRET`: (Optional)
   - `COPILOT_LLM_PROVIDER`: `mock` (or `gemini`)

---

## 3. Frontend Deployment (Vercel / Netlify)

### On Vercel:
1. Import repository and set **Root Directory** to `frontend`.
2. Framework Preset: **Vite**.
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. Environment Variables:
   - `VITE_API_URL`: `https://your-backend-service.onrender.com/api/v1`
6. Deploy!

---

## 4. Postman / cURL API Quick Reference

### Authentication
```bash
# Register
POST /api/v1/auth/register
Content-Type: application/json
{
  "email": "actor@pune.in",
  "name": "Neha Joshi",
  "role": "artist",
  "city": "Pune",
  "password": "Password123!"
}

# Login
POST /api/v1/auth/login
Content-Type: application/json
{
  "email": "actor@pune.in",
  "password": "Password123!"
}
```

### Casting Copilot
```bash
# Step 1: Parse Natural-Language Requirement
POST /api/v1/copilot/parse
Authorization: Bearer <TOKEN>
Content-Type: application/json
{
  "requirement_text": "Marathi-speaking female actor from Pune or Mumbai with theatre experience for a short film."
}

# Step 2: Match and Score Against Real Field Attributes
POST /api/v1/copilot/match
Authorization: Bearer <TOKEN>
Content-Type: application/json
{
  "criteria": {
    "profession": "Actor",
    "gender": "Female",
    "languages": ["Marathi"],
    "locations": ["Pune", "Mumbai"],
    "experience_types": ["theatre", "film"]
  },
  "limit": 5
}
```
