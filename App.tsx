// Root entry point. Expo Snack and Expo Go load this file's default export.
// Every screen still lives in the app/ folder; this file lists them for the navigator
// (the demo uses React Navigation instead of Expo Router so it runs inside Expo Snack).
import React from 'react';
import { registerRoutes } from './src/nav';
import RootLayout from './app/_layout';
import TabsLayout from './app/(tabs)/_layout';
import ScanTab from './app/(tabs)/index';
import HistoryTab from './app/(tabs)/history';
import ProfileTab from './app/(tabs)/profile';
import AdminTab from './app/(tabs)/admin';
import SignIn from './app/sign-in';
import Onboarding from './app/onboarding';
import Capture from './app/capture';
import Review from './app/review';
import Receipt from './app/receipt/[id]';
import Team from './app/admin/team';
import Employee from './app/admin/employee/[id]';
import Fleet from './app/admin/fleet';
import Settings from './app/admin/settings';

registerRoutes(
  {
    '(tabs)': TabsLayout,
    'sign-in': SignIn,
    onboarding: Onboarding,
    capture: Capture,
    review: Review,
    'receipt/[id]': Receipt,
    'admin/team': Team,
    'admin/employee/[id]': Employee,
    'admin/fleet': Fleet,
    'admin/settings': Settings,
  },
  { index: ScanTab, history: HistoryTab, profile: ProfileTab, admin: AdminTab },
);

export default function App() {
  return <RootLayout />;
}
