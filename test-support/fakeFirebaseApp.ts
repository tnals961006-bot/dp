export type FirebaseApp = { name: string };
const apps: FirebaseApp[] = [];
export function initializeApp(): FirebaseApp {
  const a = { name: 'fake' };
  apps.push(a);
  return a;
}
export function getApps() {
  return apps;
}
