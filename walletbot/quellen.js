// Kostenlose öffentliche Solana-Adressen ohne Anmeldung.
// Solana leitet jeden zum nächsten Knoten. Der in Frankfurt nimmt pump.fun-Abos an, liefert aber nichts (Stand 28.12.2026),
// darum fragen wir gezielt die Knoten in USA und Asien. "netz" = Region für die Adressabfrage, "ip" = zuletzt bekannte Adresse.
const HOST = 'api.mainnet-beta.solana.com';
module.exports = [
  { name: 'Solana USA', host: HOST, netz: '8.8.8.0/24', ip: '64.130.33.41' },
  { name: 'Solana Asien', host: HOST, netz: '203.104.0.0/16', ip: '69.162.93.143' },
  { name: 'PublicNode', host: 'solana-rpc.publicnode.com' },
];
