/** Shape of Data Dragon's tft-queues.json (fields the app reads). */
export type QueuesFile = {
  type?: string;
  version?: string;
  data: Record<string, { id: string; name: string; queueType?: string }>;
};

/** Queue IDs whose Data Dragon name is in `names`, plus hand-listed extras. */
export function resolveStandardQueueIds(
  queues: QueuesFile,
  names: readonly string[],
  extraIds: readonly number[],
): Set<number> {
  const wanted = new Set(names.map((n) => n.toUpperCase()));
  const ids = new Set<number>(extraIds);
  for (const queue of Object.values(queues.data)) {
    if (wanted.has(queue.name.toUpperCase())) ids.add(Number(queue.id));
  }
  return ids;
}

/** "HYPER ROLL" becomes "Hyper Roll". Unknown queues are "Other mode". */
export function queueLabel(queues: QueuesFile, queueId: number): string {
  const queue = queues.data[String(queueId)];
  if (!queue) return "Other mode";
  return queue.name
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
