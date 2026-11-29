import type { JobMatch, JobQuery } from "../types";
import type { Point } from "../geo";

/**
 * Any job provider plugs in here. Today: SampleJobSource (bundled demo data).
 * Tomorrow: a portal adapter (e.g. a local employers' board or a job portal API)
 * that implements the same method.
 */
export interface JobSource {
  id: string;
  search(query: JobQuery, origin: Point | null): Promise<JobMatch[]>;
}
