import { expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';
import { createSubmissionWorkflow } from '@/server/runtime/createSubmissionWorkflow';
import {
  lifecycleFixture,
  createBug,
  createAndRequestBug,
  completeNextRepair,
} from '@/server/submissions/lifecycle/lifecycleFixture';
import { bugFixture } from '@/server/submissions/bugs/bugFixture';
import { testDatabases } from '@/testing/database';
import { boardEntries } from './boardEntries';

const createDatabase = testDatabases();
const setup = lifecycleFixture(createDatabase);
const setupTriage = bugFixture(createDatabase);

test('需我处理以当前用户实际可执行的修复和更新操作为准', async () => {
  const f = await setup();
  const front = f.items[0]!.id;
  const back = f.items[1]!.id;
  const waiting = createBug(f, front, '待提交修复');
  const candidate = createAndRequestBug(f, back, '可立即更新');
  await completeNextRepair(f, 'ready-for-update', ['a'.repeat(40)]);
  const workspace = createSubmissionWorkflow(f.database, { now: f.clock.now }).workspace;
  function mine(role: keyof typeof f.users, itemId = '') {
    return boardEntries(
      workspace.getWorkspace(f.users[role].id, f.submission.id),
      itemId,
    ).flatMap((entry) =>
      entry.needsAttention && entry.kind === 'bug' ? [entry.bug.id] : [],
    );
  }
  expect(mine('developer')).toEqual([candidate.id]);
  expect(mine('tester')).toEqual([waiting.id]);
  expect(mine('developer', front)).toEqual([]);
  expect(mine('tester', back)).toEqual([]);
});

test('联合验收在任一工程下显示一张卡片，环境未确认时不计入需我处理', async () => {
  const f = await setup();
  const front = f.items[0]!.id;
  const back = f.items[1]!.id;
  f.bugs.createLinkedBugs(f.users.tester.id, f.submission.id, {
    mutationId: randomUUID(),
    submissionItemIds: [front, back],
    description: '跨工程验收',
    attachmentIds: [],
  });
  f.database.run(
    "UPDATE submission_bug SET stage = 'WAITING_FOR_VERIFICATION' WHERE submission_id = ?",
    f.submission.id,
  );
  const workspace = createSubmissionWorkflow(f.database).workspace;
  const read = () => workspace.getWorkspace(f.users.tester.id, f.submission.id);
  for (const item of ['', front, back]) {
    expect(boardEntries(read(), item)).toMatchObject([
      { kind: 'pair', needsAttention: true },
    ]);
  }
  f.database.run(
    'UPDATE submission_environment_lock SET deployment_confirmed = 0 WHERE submission_item_id = ?',
    front,
  );
  expect(boardEntries(read(), back)).toMatchObject([
    { kind: 'pair', needsAttention: false },
  ]);
});

test('待分配工程只为有分配权限的成员显示待办', async () => {
  const f = await setupTriage();
  const { bugs, workspace } = createSubmissionWorkflow(f.database);
  bugs.createBug(f.users.tester.id, f.submission.id, {
    mutationId: randomUUID(),
    submissionItemId: null,
    description: '待分诊的兼容问题',
    attachmentIds: [],
  });
  const read = (userId: string) =>
    boardEntries(workspace.getWorkspace(userId, f.submission.id), 'unassigned');
  expect(read(f.users.developerA.id)).toMatchObject([
    { kind: 'bug', needsAttention: true },
  ]);
  expect(read(f.users.member.id)).toMatchObject([{ kind: 'bug', needsAttention: false }]);
});
