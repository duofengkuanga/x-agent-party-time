import type { ReactNode } from 'react';
import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import type { SyncState } from './workspaceState';

export function SubmissionOverview({
  view,
  createBugButton,
  onDetails,
  onRefresh,
  syncState,
}: {
  view: SubmissionWorkspaceSnapshot['submission'];
  createBugButton: ReactNode;
  onDetails: () => void;
  onRefresh: () => void;
  syncState: SyncState;
}) {
  return (
    <header className="collab-workspace-overview">
      <div className="collab-workspace-overview__context">
        <span>{view.projectName}</span>
        <span>
          {view.submission.mode === 'PERSON_AGENT' ? '统一协作' : '按工程协作'}
        </span>
        <span
          className="collab-workspace-sync"
          data-sync={syncState}
          role="status"
        >
          {syncState === 'connected'
            ? '实时同步已连接'
            : syncState === 'syncing'
              ? '正在同步最新状态'
              : '连接中断，正在重连'}
        </span>
        {syncState === 'reconnecting' && (
          <button onClick={onRefresh} type="button">
            手动同步
          </button>
        )}
      </div>
      <div className="collab-workspace-overview__main">
        <div>
          <h1>{view.submission.title}</h1>
          <div className="collab-workspace-overview__meta">
            <span>
              {view.submission.status === 'ACTIVE' ? '进行中' : '已关闭'}
            </span>
            <span>测试负责人 {view.tester.displayName}</span>
            <span>{view.items.length} 个工程</span>
            {view.items.length > 0 && (
              <span className="collab-workspace-overview__branches">
                {view.items
                  .slice(0, 2)
                  .map(
                    (item) => `${item.engineering.name} / ${item.targetBranch}`,
                  )
                  .join(' · ')}
                {view.items.length > 2 && '…'}
              </span>
            )}
          </div>
        </div>
        <div className="collab-workspace-overview__actions">
          <button aria-haspopup="dialog" onClick={onDetails} type="button">
            详情与工程配置
          </button>
          {createBugButton}
        </div>
      </div>
    </header>
  );
}
