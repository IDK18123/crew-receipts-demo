// DEMO BUILD: the app talks to a simulated backend that lives on the phone.
// There is no server, no API key and no network call in this version.
import { demoClient } from '../demo';

export const DEMO_MODE = true;

export interface Session {
  access_token: string;
  user: { id: string; email?: string };
}

export const backend = demoClient;
