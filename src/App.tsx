import React, { useEffect, useState } from 'react';
import { useApp } from './context/AppContext';
import type { TabKey } from './types';
import { LockScreen } from './components/auth/LockScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { MobileShell } from './components/layout/MobileShell';
import { TopHeader } from './components/layout/TopHeader';
import { BottomTabBar } from './components/layout/BottomTabBar';
import { SettingsSheet } from './components/layout/SettingsSheet';
import { ChatPage } from './components/chat/ChatPage';
import { PostOfficePage } from './components/post/PostOfficePage';
import { MapCheckinPage } from './components/map/MapCheckinPage';
import { ListPage } from './components/list/ListPage';
import { SchedulePage } from './components/schedule/SchedulePage';

export default function App() {
  const { auth, activeTab } = useApp();

  // 采用 Lazy-Mount + Keep-Alive 常驻视图容器，彻底移除 AnimatePresence mode="wait"，
  // 无论多快连续切换 Tab 都 0 延迟、0 动画状态机死锁、绝不白屏！
  const [visitedTabs, setVisitedTabs] = useState<Record<TabKey, boolean>>({
    chat: true,
    envelope: false,
    map: false,
    list: false,
    schedule: false,
  });

  useEffect(() => {
    setVisitedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
  }, [activeTab]);

  return (
    <MobileShell>
      {!auth.unlocked ? (
        <LockScreen />
      ) : (
        <>
          <TopHeader />
          <main className="flex-1 min-h-0 relative overflow-hidden">
            {visitedTabs.chat && (
              <section
                aria-hidden={activeTab !== 'chat'}
                className={
                  activeTab === 'chat'
                    ? 'h-full w-full flex flex-col overflow-hidden tab-pane-enter'
                    : 'hidden'
                }
              >
                <ErrorBoundary pageName="聊天页面">
                  <ChatPage />
                </ErrorBoundary>
              </section>
            )}

            {visitedTabs.envelope && (
              <section
                aria-hidden={activeTab !== 'envelope'}
                className={
                  activeTab === 'envelope'
                    ? 'h-full w-full overflow-y-auto no-scrollbar tab-pane-enter'
                    : 'hidden'
                }
              >
                <ErrorBoundary pageName="信封页面">
                  <PostOfficePage />
                </ErrorBoundary>
              </section>
            )}

            {visitedTabs.map && (
              <section
                aria-hidden={activeTab !== 'map'}
                className={
                  activeTab === 'map'
                    ? 'h-full w-full flex flex-col overflow-hidden tab-pane-enter'
                    : 'hidden'
                }
              >
                <ErrorBoundary pageName="地图打卡页面">
                  <MapCheckinPage isActive={activeTab === 'map'} />
                </ErrorBoundary>
              </section>
            )}

            {visitedTabs.list && (
              <section
                aria-hidden={activeTab !== 'list'}
                className={
                  activeTab === 'list'
                    ? 'h-full w-full overflow-y-auto no-scrollbar tab-pane-enter'
                    : 'hidden'
                }
              >
                <ErrorBoundary pageName="清单页面">
                  <ListPage />
                </ErrorBoundary>
              </section>
            )}

            {visitedTabs.schedule && (
              <section
                aria-hidden={activeTab !== 'schedule'}
                className={
                  activeTab === 'schedule'
                    ? 'h-full w-full overflow-y-auto no-scrollbar tab-pane-enter'
                    : 'hidden'
                }
              >
                <ErrorBoundary pageName="课表页面">
                  <SchedulePage />
                </ErrorBoundary>
              </section>
            )}
          </main>
          <BottomTabBar />
          <SettingsSheet />
        </>
      )}
    </MobileShell>
  );
}
