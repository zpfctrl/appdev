import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from './context/AppContext';
import { LockScreen } from './components/auth/LockScreen';
import { MobileShell } from './components/layout/MobileShell';
import { TopHeader } from './components/layout/TopHeader';
import { BottomTabBar } from './components/layout/BottomTabBar';
import { SettingsSheet } from './components/layout/SettingsSheet';
import { HomePage } from './components/home/HomePage';
import { SchedulePage } from './components/schedule/SchedulePage';
import { PostOfficePage } from './components/post/PostOfficePage';
import { ListPage } from './components/list/ListPage';

export default function App() {
  const { auth, activeTab } = useApp();

  return (
    <MobileShell>
      {!auth.unlocked ? (
        <LockScreen />
      ) : (
        <>
          <TopHeader />
          <main className="flex-1 overflow-y-auto no-scrollbar relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                {activeTab === 'home' && <HomePage />}
                {activeTab === 'schedule' && <SchedulePage />}
                {activeTab === 'post' && <PostOfficePage />}
                {activeTab === 'list' && <ListPage />}
              </motion.div>
            </AnimatePresence>
          </main>
          <BottomTabBar />
          <SettingsSheet />
        </>
      )}
    </MobileShell>
  );
}
