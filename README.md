# Virtual Chemistry Lab

A browser-based interactive flame test simulator for chemistry education. Perform safe experiments, explore emission spectra, and test your chemistry knowledge.

## Features

- 🔥 **Interactive 3D Burner** — Control a simulated Bunsen burner with adjustable gas and air flow
- 🔬 **Spectroscope View** — Analyze emission spectra and compare flame colors of different salts
- 📚 **Quiz Mode** — Test your knowledge on flame test identification and chemistry concepts
- 📓 **Lab Notebook** — Record and track your experiments with detailed observations
- 🔐 **Cloud Sync** — Firebase authentication and real-time data synchronization
- 📱 **Responsive Design** — Fully responsive UI optimized for mobile, tablet, and desktop
- ⚡ **Progressive Web App** — Install on your device and use offline

## Technology Stack

- **Frontend**: React 19 + React Router 7 + Tailwind CSS 4
- **3D Graphics**: Three.js + Particle system
- **Backend**: Firebase (Auth + Firestore)
- **Build**: Vite 8
- **Development**: ESLint + React Hooks

## Getting Started

### Prerequisites

- Node.js 16+ and npm/yarn
- Firebase project (for backend)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd Virtual Chemistry Lab

# Install dependencies
npm install

# Create .env.local with your Firebase credentials
cat > .env.local << EOF
VITE_FIREBASE_API_KEY=<your-api-key>
VITE_FIREBASE_AUTH_DOMAIN=<your-project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<your-project-id>
VITE_FIREBASE_STORAGE_BUCKET=<your-project>.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=<your-sender-id>
VITE_FIREBASE_APP_ID=<your-app-id>
EOF
```

### Development

```bash
# Start development server
npm run dev

# Open browser to http://localhost:5173
```

### Production Build

```bash
# Build for production
npm run build

# Preview production build locally
npm run preview

# Lint code
npm run lint
```

## Firebase Configuration

### Firestore Security Rules

The app uses role-based security:

- **Users Collection** — Each user can read/write only their own data
- **Leaderboard Collection** — Authenticated users can read; create-only with automatic user association
- **Indexes** — Composite indexes for leaderboard and notebook queries

Rules are defined in `firestore.rules`. Deploy with:

```bash
firebase deploy --only firestore:rules
```

### Firestore Indexes

Composite indexes for optimal query performance are configured in `firestore.indexes.json`:

- Leaderboard queries (by mode, timestamp)
- Notebook entry queries (by owner, creation date)

Deploy with:

```bash
firebase deploy --only firestore:indexes
```

## Deployment

### Firebase Hosting

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase (if not done)
firebase init hosting

# Deploy to Firebase Hosting
npm run build
firebase deploy --only hosting
```

### Custom Domain

1. In Firebase Console → Hosting → Connect Domain
2. Add your domain and follow DNS verification steps
3. SSL certificate auto-provisioned within 24 hours

## Progressive Web App (PWA)

The app includes PWA support for offline functionality:

- **Service Worker** (`public/service-worker.js`) — Caches static assets
- **Web App Manifest** (`public/manifest.json`) — Install prompt and home screen icon
- **Add-to-Home-Screen** — Prompts users to install on mobile devices

To install:
- **iOS**: Safari → Share → Add to Home Screen
- **Android**: Chrome → Menu → Install app

## Accessibility

The app follows WCAG 2.1 Level AA standards:

- Semantic HTML (`<section>`, `<article>`, `<main>`)
- ARIA labels and roles for screen readers
- Skip-to-main-content link
- Keyboard navigation support
- High contrast color scheme
- Focus indicators on interactive elements

## Performance Optimization

- **Code Splitting** — React Router lazy loading with Suspense fallback
- **Three.js Optimization** — Memoized components, 60 FPS cap, dynamic particle budgets
- **Bundle Analysis** — Tree-shaking, minification via Vite

## Environment Variables

Required `.env.local` for local development:

```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

Optional (for production):

```
VITE_APP_ENV=production
```

## Project Structure

```
src/
├── components/
│   ├── BunsenBurner.jsx        # 3D burner visualization
│   ├── FlameEffect.jsx         # Particle system
│   ├── SpectroscopeView.jsx    # Spectroscope UI
│   ├── auth/
│   │   └── ProtectedRoute.jsx  # Auth guard
│   └── common/
│       ├── ErrorBoundary.jsx   # Error fallback
│       ├── LoadingSpinner.jsx  # Suspense fallback
│       └── ToastProvider.jsx   # Toast notifications
├── pages/
│   ├── Home.jsx                # Landing page
│   ├── Lab.jsx                 # Experiment interface
│   ├── Quiz.jsx                # Quiz mode
│   ├── Notebook.jsx            # Experiment log
│   ├── Profile.jsx             # User profile
│   └── Auth.jsx                # Login/Register
├── contexts/
│   └── AuthContext.jsx         # Auth state management
├── services/
│   └── firestoreService.js     # Firebase operations
├── data/
│   ├── salts.js                # Salt data & flame colors
│   └── emissionSpectra.js      # Spectroscopic data
├── utils/
│   ├── notebookStorage.js      # Local/cloud sync
│   └── validation.js           # Input validation
├── App.jsx                     # Router & layout
├── main.jsx                    # Entry point
└── App.css                     # Global styles

public/
├── manifest.json               # PWA manifest
├── service-worker.js           # Offline caching
└── favicon.svg                 # App icon
```

## Troubleshooting

### Flame not rendering

- Check browser console for WebGL errors
- Verify Three.js is loaded (check Network tab)
- Try disabling hardware acceleration in browser settings

### Firebase connection errors

- Verify Firebase credentials in `.env.local`
- Check Firestore rules in Firebase Console
- Ensure internet connection is active

### PWA not installing

- Use HTTPS (required for service workers)
- Check browser's PWA support (Chrome, Edge, Samsung recommended)
- Clear browser cache and reload

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari 14+, Chrome Android)

## License

This project is licensed under the MIT License. See LICENSE for details.

## Contributing

Contributions are welcome! Please follow the existing code style and test thoroughly before submitting pull requests.

## Support

For issues, feature requests, or feedback, please open an issue on GitHub.
