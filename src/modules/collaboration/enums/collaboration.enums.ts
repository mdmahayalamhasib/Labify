export enum BoardPostKind {
  OFFER = "OFFER",
  REQUEST = "REQUEST",
}

export enum BoardPostStatus {
  OPEN = "OPEN",
  CLOSED = "CLOSED",
}

export enum ProposalStatus {
  PENDING = "PENDING",
  ACCEPTED = "ACCEPTED",
  DECLINED = "DECLINED",
  WITHDRAWN = "WITHDRAWN",
}

export enum CollaborationStatus {
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum ParticipantRole {
  OWNER = "OWNER",
  PARTNER = "PARTNER",
}

// Every collaboration starts with these agreement items, in this order.
export enum AgreementItemKind {
  SCOPE = "SCOPE",
  TIMELINE = "TIMELINE",
  DATA_SHARING = "DATA_SHARING",
  AUTHORSHIP = "AUTHORSHIP",
}
