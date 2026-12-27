import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from './context/AppContext';
import { LockScreen } from './components/auth/LockScreen';
import { MobileShell } from './components/layout/MobileShell';
import { TopHeader } from './components/layout/TopHeader';
import { BottomTabBar } from './components/layout/BottomTabBar';
import { SettingsSheet } from './components/layout/SettingsSheet';
import { ChatPage } from './components/chat/ChatPage';
import { PostOfficePage } from './components/post/PostOfficePage';
import { ListPage } from './components/list/ListPage';
import { SchedulePage } from './components/schedule/SchedulePage';

export default function App() {
  const { auth, activeTab } = useApp();

  return (
    <MobileShell>
      {!auth.unlocked ? (
        <LockScreen />
      ) : (
        <>
          <TopHeader />
          <main
            className={`flex-1 relative ${
              activeTab === 'chat' ? 'overflow-hidden flex flex-col' : 'overflow-y-auto no-scrollbar'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={activeTab === 'chat' ? 'h-full flex flex-col' : ''}
              >
                {activeTab === 'chat' && <ChatPage />}
                {activeTab === 'envelope' && <PostOfficePage />}
                {activeTab === 'list' && <ListPage />}
                {activeTab === 'schedule' && <SchedulePage />}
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
