import './globals.css'
import type { Metadata } from 'next'
import Link from 'next/link'
import { JetBrains_Mono } from 'next/font/google'

const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '700'] })

export const metadata: Metadata = {
  title: 'Project North Star — CC',
  description: 'XRPL Private AMM Trading Ecosystem',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark selection:bg-cyan-500/30 selection:text-cyan-200 h-full">
      <body className={`${mono.className} bg-zinc-950 text-zinc-200 antialiased overflow-x-hidden text-xs h-full`}>
        <div className="flex-1 h-full bg-zinc-950 flex flex-col select-text">
          
          {/* Low-Profile Structural Command Ribbon */}
          <header className="sticky top-0 z-50 bg-zinc-950 border-b border-zinc-800 select-none">
            <div className="max-w-full mx-auto px-3">
              <div className="flex justify-between items-center h-14">
              <div className="flex items-center gap-2.5 font-mono">
              {/* Canonical XRP Blue Title */}
              <span className="text-base font-black tracking-widest text-[#00A8FF] drop-shadow-[0_0_8px_rgba(0,168,255,0.5)]">
               NORTH STAR
              </span>
  
  {/* Tactical Pill Badge with Live Pulse Ping */}
  <div className="flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-950/30 px-2.5 py-0.5 backdrop-blur-md">
    <span className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
    </span>
    
    <span className="text-xs font-medium tracking-wider text-cyan-300">
      {'//xrpl.closed.loop.liquidity.matrix'}
    </span>
  </div>
</div>
                
                <nav className="flex items-center border-l border-zinc-800 h-14 pl-1">
                  {[
                    { label: 'HOLODECK', href: '/' },
                    { label: 'RADAR', href: '/radar' },
                    { label: 'BOT', href: '/bot' },
                    { label: 'MATRIX', href: '/matrix' },
                    { label: 'PULSE', href: '/pulse' },
                    { label: 'COMMS', href: '/comms' },
                    { label: 'LODESTONE', href: '/lodestone' },
                    { label: 'GEV', href: '/gev' },
                  ].map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      className="px-3 h-14 flex items-center text-sm text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 border-r border-transparent hover:border-zinc-800 transition-all font-medium tracking-wide"
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col min-h-0 bg-zinc-950">
            {children}
          </main>

          {/* Core Footer Metric Bar */}
          <footer className="border-t border-zinc-900 bg-zinc-950 select-none">
            <div className="max-w-full mx-auto px-3 py-3 flex items-center justify-between text-sm text-zinc-600">
              <div>SYS_STATUS: RUNNING // LOCAL_SECURE_NODE</div>
              <div>PROJECT NORTH STAR v2026.2</div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
