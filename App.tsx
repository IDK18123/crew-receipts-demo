/// <reference types="expo/types" />
// Root entry point (Expo Snack requires an App.js / App.tsx file with a default export).
// It renders the same expo-router app as index.js: every screen lives in the app/ folder.
import React from 'react';
import { ExpoRoot } from 'expo-router';

export default function App() {
  const ctx = require.context('./app');
  return <ExpoRoot context={ctx} />;
}
