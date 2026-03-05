export type InstanceStatus =
  | "created"
  | "starting"
  | "started"
  | "stopping"
  | "stopped"
  | "suspended"
  | "destroying"
  | "destroyed"
  | "error";

export type InstanceConfig = {
  instanceId: string;
  region: string;
  gatewayToken: string;
  volumeSizeGb?: number;
  extraEnv?: Record<string, string>;
  snapshotId?: string;
};

export type ProvisionResult = {
  appName: string;
  machineId: string;
  volumeId: string;
  gatewayUrl: string;
};

export type MachineStatus = {
  id: string;
  state: InstanceStatus;
  region: string;
  createdAt: string;
  updatedAt: string;
};

export type CloudProvider = {
  provisionInstance(config: InstanceConfig): Promise<ProvisionResult>;
  startInstance(appName: string, machineId: string): Promise<void>;
  stopInstance(appName: string, machineId: string): Promise<void>;
  destroyApp(appName: string): Promise<void>;
  getInstanceStatus(appName: string, machineId: string): Promise<MachineStatus>;
  waitForInstanceState(
    appName: string,
    machineId: string,
    desiredState: InstanceStatus,
    timeoutSeconds?: number,
  ): Promise<MachineStatus>;
  snapshotVolume?(appName: string, volumeId: string): Promise<{ id: string }>;
};
