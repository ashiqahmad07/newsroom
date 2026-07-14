import { Global, Module } from "@nestjs/common";
import { PermissionGuard } from "./permission.guard";
import { PolicyService } from "./policy.service";

@Global()
@Module({
  providers: [PolicyService, PermissionGuard],
  exports: [PolicyService, PermissionGuard],
})
export class PolicyModule {}
