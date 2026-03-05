import { createFlyProvider } from "./fly";
import type { CloudProvider } from "./types";

let _provider: CloudProvider | null = null;

export function getCloudProvider(): CloudProvider {
  if (!_provider) _provider = createFlyProvider();
  return _provider;
}

export type { CloudProvider } from "./types";
export type { InstanceConfig, InstanceStatus, MachineStatus, ProvisionResult } from "./types";
