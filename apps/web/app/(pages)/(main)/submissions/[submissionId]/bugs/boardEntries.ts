import type { BugView } from '@/contracts/submissions/bug';
import type { UpdateBatchView } from '@/contracts/submissions/update';
import type { SubmissionWorkspaceSnapshot } from '@/contracts/submissions/workspace';
import { pendingDeliveryFor, type MainStage } from './boardModel';
import { actionableInteraction } from './developerDetailModel';
import { linkedReviewPairFor, type LinkedReviewPair } from './testerDetailModel';

type BoardEntry = {
  stage: MainStage;
  needsAttention: boolean;
} & (
  | { kind: 'bug'; bug: BugView; interactionId?: string }
  | { kind: 'batch'; batch: UpdateBatchView; interactionId?: string }
  | { kind: 'pair'; pair: LinkedReviewPair }
);

export function boardEntries(snapshot: SubmissionWorkspaceSnapshot, itemId: string) {
  const entries: BoardEntry[] = [];
  const tester = snapshot.currentUser.id === snapshot.submission.submission.testerUserId;
  const matchesItem = (bug: BugView) =>
    !itemId || (bug.submissionItemId ?? 'unassigned') === itemId;
  const updatingIds = new Set<string>();

  for (const bug of snapshot.bugs) {
    if (bug.archivedAt || bug.stage === 'CANCELLED') continue;
    const pair = tester && bug.linkedReview && linkedReviewPairFor(bug, snapshot.bugs);
    if (pair && pair.column) {
      if (
        pair.primary.id === bug.id &&
        (matchesItem(pair.frontend) || matchesItem(pair.backend))
      ) {
        entries.push({
          kind: 'pair',
          stage: pair.column,
          pair,
          needsAttention:
            pair.ready &&
            pair.column === 'WAITING_FOR_VERIFICATION' &&
            [pair.frontend, pair.backend].some((side) =>
              side.availableActions.includes('VERIFY_PASS'),
            ),
        });
      }
      continue;
    }
    if (!matchesItem(bug)) continue;
    if (!tester && bug.stage === 'UPDATING') {
      updatingIds.add(bug.id);
      continue;
    }
    const repair = snapshot.repairByBug[bug.id];
    const interaction =
      !tester && bug.stage === 'REPAIRING'
        ? actionableInteraction(repair?.timeline)
        : undefined;
    const needsAttention =
      (bug.stage === 'WAITING_FOR_REPAIR' &&
        !bug.submissionItemId &&
        bug.availableActions.includes('ASSIGN')) ||
      bug.availableActions.includes('REQUEST_REPAIR') ||
      bug.availableActions.includes('VERIFY_PASS') ||
      Boolean(interaction) ||
      (!tester &&
        bug.stage === 'REPAIRING' &&
        Boolean(repair?.availableActions.length)) ||
      (!tester &&
        bug.stage === 'WAITING_FOR_UPDATE' &&
        (Boolean(
          pendingDeliveryFor(bug, snapshot)?.availableActions.includes('FREEZE_NOW'),
        ) ||
          snapshot.updateBatches.some(
            (batch) =>
              batch.state === 'FAILED' &&
              batch.availableActions.length > 0 &&
              batch.entries.some((entry) => entry.bugId === bug.id),
          )));
    entries.push({
      kind: 'bug',
      stage: bug.stage,
      bug,
      interactionId: interaction?.id,
      needsAttention,
    });
  }

  for (const batch of snapshot.updateBatches) {
    if (
      batch.state === 'COMPLETED' ||
      !batch.entries.some(({ bugId }) => updatingIds.has(bugId))
    )
      continue;
    const interaction = actionableInteraction(batch.timeline);
    entries.push({
      kind: 'batch',
      stage: 'UPDATING',
      batch,
      interactionId: interaction?.id,
      needsAttention: Boolean(interaction || batch.availableActions.length),
    });
  }
  return entries;
}
