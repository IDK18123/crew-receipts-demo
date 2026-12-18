# CrewReceipts — Demo

A **demo-only** build of CrewReceipts, a receipt app for traveling crews: scan a receipt, check the fields, submit, and accounting gets a report.

This build has **no backend**. Everything is simulated on the phone, and the app says so on every screen:

| Feature | In this demo |
|---|---|
| Sign-in | Simulated. Any email, then any 6-digit code (e.g. `123456`). Nothing is sent. |
| Receipt scanning | Simulated. Returns rotating **sample** values; your photo is not read. |
| Submit / "Sent to accounting" | Simulated. Validation, duplicate and odometer checks run; no email is sent. |
| Data | Fictional sample employees, jobs, vehicles and receipts, stored only on the phone. |

Try: the Scan button (or **Sample (demo)** on the camera screen), History filters, the Admin tab (totals, team, jobs & vehicles, accounting email), and **Profile → Demo mode** (simulate no signal, employee vs. manager view, reset data).

Run locally: `npm install && npx expo start`, then open in Expo Go (SDK 58).

## Navigation (Expo Snack compatibility)

This demo uses plain React Navigation instead of Expo Router, because Expo Router's
deep-link setup crashes inside the Expo Snack runtime ("Cannot make a deep link into a
standalone app with no custom scheme defined"). The screens still live in `app/`;
`App.tsx` registers them and `src/nav` provides the small router API they use
(`useRouter`, `useLocalSearchParams`, `Stack`, `Tabs`, ...).
