import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";
import { ProposalStatus } from "../enums/collaboration.enums";

export class CreateProposalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  message!: string;
}

export class DecideProposalDto {
  @IsIn([ProposalStatus.ACCEPTED, ProposalStatus.DECLINED])
  status!: ProposalStatus.ACCEPTED | ProposalStatus.DECLINED;
}
