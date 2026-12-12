// Ledger refType values for earned credits. Each (user, refType, refId) pays
// out at most once, and each user can earn from a refType at most
// `dailyCap` times per UTC day.
export const RewardType = {
  EQUIPMENT_SHARE: "equipment-share",
  PROPOSAL_REVIEW: "proposal-review",
  COLLAB_REVIEW: "collab-review",
  COLLAB_COMPLETE: "collab-complete",
} as const;
export type RewardType = (typeof RewardType)[keyof typeof RewardType];

export const REWARD_RULES: Record<RewardType, { reason: string; amount?: number; dailyCap: number }> = {
  // Amount mirrors what the booker paid, split between the lab owners.
  [RewardType.EQUIPMENT_SHARE]: { reason: "Equipment shared", dailyCap: 20 },
  [RewardType.PROPOSAL_REVIEW]: { reason: "Reviewed a proposal", amount: 1, dailyCap: 10 },
  [RewardType.COLLAB_REVIEW]: { reason: "Reviewed a collaborator", amount: 2, dailyCap: 5 },
  [RewardType.COLLAB_COMPLETE]: { reason: "Completed a collaboration", amount: 5, dailyCap: 3 },
};

export const BadgeCode = {
  FIRST_SHARE: "FIRST_SHARE",
  SHARING_CHAMPION: "SHARING_CHAMPION",
  FIRST_COLLABORATION: "FIRST_COLLABORATION",
  SEASONED_COLLABORATOR: "SEASONED_COLLABORATOR",
  HELPFUL_REVIEWER: "HELPFUL_REVIEWER",
} as const;
export type BadgeCode = (typeof BadgeCode)[keyof typeof BadgeCode];

// Badge earned once the user has this many rewards of the given type.
export const BADGE_THRESHOLDS: { code: BadgeCode; type: RewardType; count: number }[] = [
  { code: BadgeCode.FIRST_SHARE, type: RewardType.EQUIPMENT_SHARE, count: 1 },
  { code: BadgeCode.SHARING_CHAMPION, type: RewardType.EQUIPMENT_SHARE, count: 10 },
  { code: BadgeCode.FIRST_COLLABORATION, type: RewardType.COLLAB_COMPLETE, count: 1 },
  { code: BadgeCode.SEASONED_COLLABORATOR, type: RewardType.COLLAB_COMPLETE, count: 5 },
  { code: BadgeCode.HELPFUL_REVIEWER, type: RewardType.COLLAB_REVIEW, count: 5 },
];
