# Laweike Self-Heating Hot Pot

A static browser prototype for a SuperMart ERP-style interface.

## Run locally

The project has no build step or package dependencies. Serve the repository root with Python:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

You can also open `index.html` directly, but a local HTTP server matches GitHub Pages behavior and avoids browser restrictions on locally served resources.

## Repository layout

- `index.html` — page markup, navigation, and app shell
- `style.css` — light/dark theme variables and interface styles
- `main.js` — hash-based tab navigation and theme/reset controls

This repository does not currently contain a `package.json`, build script, or test suite.
