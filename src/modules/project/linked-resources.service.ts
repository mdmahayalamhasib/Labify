import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AccountRole } from "@/common/enums/account-role.enum";
import { AuthUser } from "@/common/interfaces/auth-user.interface";
import { LinkedResource, LinkedResourceKind } from "./entities/linked-resource.entity";
import { Project } from "./entities/project.entity";

@Injectable()
export class LinkedResourcesService {
  constructor(
    @InjectRepository(LinkedResource)
    private readonly resourceRepository: Repository<LinkedResource>,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
  ) {}

  async list(projectId: string) {
    await this.assertProject(projectId);
    return this.resourceRepository.find({
      where: { projectId },
      order: { createdAt: "DESC" },
    });
  }

  async add(
    projectId: string,
    input: { title: string; url: string; kind: LinkedResourceKind },
    user: AuthUser,
  ) {
    await this.assertProject(projectId);
    return this.resourceRepository.save(
      this.resourceRepository.create({ ...input, projectId, addedById: user.id }),
    );
  }

  async remove(projectId: string, resourceId: string, user: AuthUser) {
    const resource = await this.resourceRepository.findOne({ where: { resourceId, projectId } });
    if (!resource) throw new NotFoundException("Resource not found");
    if (resource.addedById !== user.id && !user.roles.includes(AccountRole.ADMIN)) {
      throw new ForbiddenException("Only the person who added this resource can remove it");
    }
    await this.resourceRepository.delete({ resourceId });
    return { message: "Resource removed successfully" };
  }

  private async assertProject(projectId: string) {
    const exists = await this.projectRepository.exist({ where: { projectId } });
    if (!exists) throw new NotFoundException("Project not found");
  }
}
