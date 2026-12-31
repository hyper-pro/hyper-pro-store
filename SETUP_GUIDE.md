# Hyper Pro Store — Quick Setup Guide

This project is ready for **GitHub Pages** hosting with **Firebase v13.5.1** (Firestore + Auth + Analytics) and **GitHub Repo image uploads**.

---

## 1. Enable Firebase Services

Open the [Firebase Console](https://console.firebase.google.com/) and select project **`hyper-pro-store`**:

1. **Cloud Firestore**
   - Go to **Build → Firestore Database → Create database**.
   - Start in **Production mode**.
2. **Authentication**
   - Go to **Build → Authentication → Get started**.
   - Enable **Email/Password**.
   - Go to **Users → Add user** and create your admin account (email + password).
   - **Copy the User UID** of that account.

---

## 2. Deploy Firestore Security Rules

Open **`firestore.rules`** in this folder.

- Copy its contents and paste them into **Firebase Console → Firestore Database → Rules → Publish**.
- *(Or via CLI: `firebase deploy --only firestore:rules` using the included `firebase.json`.)*

---

## 3. Grant Admin Access to Your Account

Because `firestore.rules` locks down product writes and your private GitHub token:

1. In **Firestore Database → Data**, click **Start collection**.
2. Collection ID: **`admins`**
3. Document ID: **paste your User UID** from Step 1.
4. Add a field: `role` = `"admin"` (string) → **Save**.

Now only your account can add/edit/delete products and read/save your GitHub token in `admin_secrets/github`.

---

## 4. Configure WhatsApp & GitHub Image Repo

1. Open `admin.html` (locally via a simple server like Live Server or after deploying to GitHub Pages).
2. Sign in with the email & password from Step 1.
3. Go to **Settings**:
   - **Store & WhatsApp Checkout**: enter your WhatsApp number with country code (digits only, e.g., `94771234567`), currency symbol, store name, and click **Save Store Settings**.
   - **GitHub Image Storage**:
     1. Create a public GitHub repo to store images (e.g., `username/hyper-pro-assets`). *(A public repo ensures image URLs load for all visitors on the store.)*
     2. Create a **Fine-grained Personal Access Token** in GitHub → Settings → Developer settings → Personal access tokens.
        - Select only your assets repository.
        - Under **Repository permissions**, set **Contents** to **Read and write**.
     3. Paste `owner/repo`, branch (`main`), folder (`assets/products`), and the token in **Admin → Settings → GitHub Image Storage**.
     4. Click **Test Connection**, then **Save GitHub Settings**.

---

## 5. Deploy to GitHub Pages

1. Push the contents of `hyper-pro-store/` to your GitHub repository (e.g., `main` branch root).
2. Go to **Repository Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch** → select `main` / `/ (root)` → **Save**.
4. Your storefront is live at `https://<username>.github.io/<repo>/` and your admin console is at `https://<username>.github.io/<repo>/admin.html`.

*(Tip: Add `<username>.github.io` under **Firebase Console → Authentication → Settings → Authorized domains** if prompted.)*

---

## Security Notes

- Your GitHub token is stored in **`admin_secrets/github`**, which is **strictly admin-only** in `firestore.rules` (public visitors can never read it).
- Your WhatsApp number & store info live in **`settings/store`**, which is publicly readable so checkout buttons work.
- All user-supplied text (descriptions, tags, names) is HTML-escaped to prevent XSS.
- Keep your assets repo **public** so `raw.githubusercontent.com` image links load properly on the public storefront.
