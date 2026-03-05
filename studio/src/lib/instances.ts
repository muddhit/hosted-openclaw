import { convexMutation, convexQuery } from "@/lib/convex";

export type StoredInstance = {
  id: string;
  appName: string;
  machineId: string;
  volumeId: string;
  region: string;
  status: string;
  gatewayUrl: string;
  gatewayToken: string;
  createdAt: string;
  updatedAt: string;
  lastSnapshotId?: string;
};

function toStoredInstance(row: Record<string, unknown>): StoredInstance {
  return {
    id: row.instanceId as string,
    appName: row.appName as string,
    machineId: row.machineId as string,
    volumeId: row.volumeId as string,
    region: row.region as string,
    status: row.status as string,
    gatewayUrl: row.gatewayUrl as string,
    gatewayToken: row.gatewayToken as string,
    createdAt: row.createdAt as string,
    updatedAt: row.updatedAt as string,
    lastSnapshotId: row.lastSnapshotId as string | undefined,
  };
}

export async function getAllInstances(userId: string): Promise<StoredInstance[]> {
  const rows = await convexQuery("instances:getAll", { userId });
  return (rows as Record<string, unknown>[])
    .map(toStoredInstance)
    .filter((i) => i.status !== "destroyed");
}

export async function getRestorableInstances(userId: string): Promise<StoredInstance[]> {
  const rows = await convexQuery("instances:getAll", { userId });
  return (rows as Record<string, unknown>[])
    .map(toStoredInstance)
    .filter((i) => i.status === "destroyed" && !!i.lastSnapshotId);
}

export async function getInstance(userId: string, id: string): Promise<StoredInstance | null> {
  const row = await convexQuery("instances:getById", { userId, instanceId: id });
  if (!row) return null;
  return toStoredInstance(row as Record<string, unknown>);
}

export async function createInstance(userId: string, instance: StoredInstance): Promise<StoredInstance> {
  await convexMutation("instances:create", {
    userId,
    instanceId: instance.id,
    appName: instance.appName,
    machineId: instance.machineId,
    volumeId: instance.volumeId,
    region: instance.region,
    status: instance.status,
    gatewayUrl: instance.gatewayUrl,
    gatewayToken: instance.gatewayToken,
    createdAt: instance.createdAt,
    updatedAt: instance.updatedAt,
  });
  return instance;
}

export async function updateInstance(
  userId: string,
  id: string,
  updates: Partial<StoredInstance>,
): Promise<StoredInstance | null> {
  const result = await convexMutation("instances:update", {
    userId,
    instanceId: id,
    status: updates.status,
    lastSnapshotId: updates.lastSnapshotId,
    updatedAt: new Date().toISOString(),
  });
  if (!result) return null;
  return getInstance(userId, id);
}

export async function deleteInstance(userId: string, id: string): Promise<boolean> {
  return (await convexMutation("instances:markDestroyed", { userId, instanceId: id })) as boolean;
}
