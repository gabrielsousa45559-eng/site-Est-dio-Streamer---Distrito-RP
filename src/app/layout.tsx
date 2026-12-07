import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Distrito RP | Estúdio Streamer', description: 'Painel oficial de criadores e streamers da Distrito RP.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
