import type { BugView } from '../../../../../../contracts/submissions/bug';
import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import type { DeveloperTimelineEntry } from './developerDetailModel';
import {
  RepairAttemptDetails,
  type RunWorkspaceAction,
} from './repairTimeline';
import { ExternalUpdateReport, UpdateAttemptDetails } from './updateDetails';
import { ProgressAttachments } from './attachments';
import { formatDateTime } from './boardModel';
import { ExecutionRoundTabs } from './executionRound';

export function DeveloperTimeline({
  entries,
  interactionId,
  bug,
  snapshot,
  pending,
  run,
  onOpenBatch,
}: {
  entries: DeveloperTimelineEntry[];
  interactionId?: string;
  bug: BugView;
  snapshot: SubmissionWorkspaceSnapshot;
  pending: boolean;
  run: RunWorkspaceAction;
  onOpenBatch: (batchId: string) => void;
}) {
  const current = entries.find(
    (entry) => entry.kind === 'repair' || entry.kind === 'update',
  );
  const latestRepair = entries.find((entry) => entry.kind === 'repair');
  const latestUpdate = entries.find((entry) => entry.kind === 'update');
  const rounds = entries.filter(
    (entry) => entry.kind === 'repair' || entry.kind === 'update',
  );
  const events = entries.filter(
    (entry) => entry.kind === 'event' || entry.kind === 'report',
  );
  return (
    <section aria-label="修复与更新记录">
      <ExecutionRoundTabs
        label="修复与更新轮次"
        initialRoundId={
          interactionId
            ? rounds.find(({ node }) =>
                node.interactions.some(({ id }) => id === interactionId),
              )?.id
            : undefined
        }
        rounds={rounds.map((entry) => ({
          id: entry.id,
          label:
            entry.kind === 'repair'
              ? `第 ${entry.node.attempt} 轮修复`
              : `第 ${entry.round} 轮更新`,
          content:
            entry.kind === 'repair' ? (
              <RepairAttemptDetails
                bug={bug}
                node={entry.node}
                repair={snapshot.repairByBug[bug.id] ?? null}
                latest={entry.id === latestRepair?.id}
                current={entry.id === current?.id}
                pending={pending}
                run={run}
                currentSessionId={
                  latestRepair?.kind === 'repair'
                    ? latestRepair.node.sessionId
                    : null
                }
              />
            ) : (
              <UpdateAttemptDetails
                batch={entry.batch}
                node={entry.node}
                round={entry.round}
                latest={
                  entry.batch.timeline
                    .filter((node) => node.kind === 'UPDATE_ATTEMPT')
                    .at(-1)?.id === entry.id
                }
                current={entry.id === current?.id}
                pending={pending}
                run={run}
                onOpenBatch={onOpenBatch}
                currentSessionId={
                  latestUpdate?.kind === 'update'
                    ? latestUpdate.node.sessionId
                    : null
                }
              />
            ),
        }))}
      />
      <ol className="collab-developer-timeline">
        {events.map((entry) => (
          <li key={entry.id}>
            {entry.kind === 'report' ? (
              <ExternalUpdateReport node={entry.node} />
            ) : (
              <section className="collab-developer-event">
                <header>
                  <strong>
                    {entry.node.kind === 'BUG_REGISTERED'
                      ? '缺陷已登记'
                      : entry.node.kind === 'VERIFICATION'
                        ? entry.node.result === 'PASSED'
                          ? '测试验收通过'
                          : '测试反馈：还有问题'
                        : entry.node.kind === 'REOPEN'
                          ? '测试重新打开缺陷'
                          : entry.node.kind === 'CANCELLED'
                            ? '缺陷已关闭'
                            : '缺陷已恢复'}
                  </strong>
                  <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                </header>
                {entry.node.kind === 'VERIFICATION' ||
                entry.node.kind === 'REOPEN' ? (
                  <>
                    <p>
                      {entry.node.kind === 'VERIFICATION'
                        ? entry.node.comment
                        : entry.node.feedback}
                    </p>
                    <ProgressAttachments attachments={entry.node.attachments} />
                  </>
                ) : null}
              </section>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
