import { TaskStatus } from "@/common/enums/task-status.enum";
import { MilestoneStatus } from "@/common/enums/milestone-status.enum";
import { Milestone } from "@/modules/milestone/entities/milestone.entity";
import { Task } from "@/modules/task/entities/task.entity";

export type MilestonePace =
  | "ahead"
  | "on_track"
  | "behind"
  | "overdue"
  | "complete";

export type MilestoneTaskSnapshot = {
  taskId: string;
  title: string;
  status: TaskStatus;
};

export type MilestoneProgress = Milestone & {
  progress: number;
  taskCount: number;
  completedTaskCount: number;
  summary: string;
  remaining: MilestoneTaskSnapshot[];
  nextStep: MilestoneTaskSnapshot | null;
  daysLeft: number | null;
  pace: MilestonePace | null;
};

const OPEN_RANK: Record<TaskStatus, number> = {
  [TaskStatus.IN_PROGRESS]: 0,
  [TaskStatus.BLOCKED]: 1,
  [TaskStatus.TODO]: 2,
  [TaskStatus.COMPLETED]: 3,
};

export function withMilestoneProgress(milestone: Milestone): MilestoneProgress {
  const tasks = milestone.tasks ?? [];
  const taskCount = tasks.length;
  const completedTaskCount = tasks.filter(
    (task) => task.status === TaskStatus.COMPLETED,
  ).length;
  const progress =
    taskCount === 0 ? 0 : Math.round((completedTaskCount / taskCount) * 100);
  const remaining = tasks
    .filter((task) => task.status !== TaskStatus.COMPLETED)
    .sort((left, right) => OPEN_RANK[left.status] - OPEN_RANK[right.status])
    .map(snapshot);
  const daysLeft = daysUntil(milestone.dueDate);

  return {
    ...milestone,
    progress,
    taskCount,
    completedTaskCount,
    summary: describeProgress(progress, taskCount, remaining.length),
    remaining,
    nextStep: remaining[0] ?? null,
    daysLeft,
    pace: describePace(progress, remaining.length, daysLeft),
    status: progressStatus(tasks, progress, milestone.status),
  };
}

function snapshot(task: Task): MilestoneTaskSnapshot {
  return {
    taskId: task.taskId,
    title: task.title,
    status: task.status,
  };
}

function describeProgress(
  progress: number,
  taskCount: number,
  remainingCount: number,
): string {
  if (taskCount === 0) return "0% done, no tasks yet";
  if (remainingCount === 0) return "100% done, nothing remaining";
  const noun = remainingCount === 1 ? "task" : "tasks";
  return `${progress}% done, ${remainingCount} ${noun} remaining`;
}

function describePace(
  progress: number,
  remainingCount: number,
  daysLeft: number | null,
): MilestonePace | null {
  if (progress === 100) return "complete";
  if (daysLeft == null) return null;
  if (daysLeft < 0) return "overdue";
  if (daysLeft >= remainingCount * 2) return "ahead";
  if (daysLeft >= remainingCount) return "on_track";
  return "behind";
}

function daysUntil(due?: Date | string | null): number | null {
  if (!due) return null;
  const dueDate = new Date(due);
  if (Number.isNaN(dueDate.getTime())) return null;

  const today = new Date();
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  const dueUtc = Date.UTC(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate(),
  );

  return Math.round((dueUtc - todayUtc) / 86400000);
}

function progressStatus(
  tasks: Task[],
  progress: number,
  stored: MilestoneStatus,
): MilestoneStatus {
  if (tasks.length === 0) return stored;
  if (progress === 100) return MilestoneStatus.COMPLETED;
  if (
    tasks.some(
      (task) =>
        task.status === TaskStatus.IN_PROGRESS ||
        task.status === TaskStatus.COMPLETED ||
        task.status === TaskStatus.BLOCKED,
    )
  ) {
    return MilestoneStatus.IN_PROGRESS;
  }
  return MilestoneStatus.PENDING;
}
