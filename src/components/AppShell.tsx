import React from 'react';
import {
  Dumbbell,
  ClipboardList,
  Utensils,
  LineChart,
  Settings,
  WifiOff,
  LogOut,
} from 'lucide-react';
import type { AppTab } from '../types';

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  userEmail: string | null;
  isOffline: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'workout', label: 'Antrenman', icon: Dumbbell },
  { id: 'program', label: 'Programım', icon: ClipboardList },
  { id: 'nutrition', label: 'Beslenme', icon: Utensils },
  { id: 'analytics', label: 'Grafikler', icon: LineChart },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onTabChange,
  userEmail,
  isOffline,
  onSignOut,
  children,
}) => {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-zinc-800/80 bg-zinc-900/50 backdrop-blur-xl z-30">
        <div className="p-5 flex items-center gap-3 border-b border-zinc-800/80">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white leading-none">Sporum</h1>
            <p className="text-[11px] text-zinc-400 mt-1">Antrenman &amp; Beslenme</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-all ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800/80 space-y-3">
          {isOffline && (
            <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>Çevrimdışı Mod (Önbellek Aktif)</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-300 truncate">
                {userEmail || 'Sporcu'}
              </p>
              <p className="text-[11px] text-zinc-500">Senkronizasyon hazır</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Kilitle (Çıkış Yap)"
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-zinc-800/70 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 pt-safe bg-zinc-950/80 backdrop-blur-2xl border-b border-white/[0.08] px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Dumbbell className="w-4 h-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-white">Sporum</span>
        </div>
        {isOffline ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-full px-2.5 py-1">
            <WifiOff className="w-3 h-3" />
            Çevrimdışı
          </span>
        ) : (
          <span className="text-[11px] text-zinc-400 truncate max-w-[160px]">
            {userEmail}
          </span>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-28 md:pb-10">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (5 items - Apple HIG Tab Bar) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-zinc-950/85 backdrop-blur-2xl border-t border-white/[0.08] pb-safe">
        <div className="grid grid-cols-5 h-[56px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] active:scale-95 transition-all ${
                  active ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[10px] font-medium leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
