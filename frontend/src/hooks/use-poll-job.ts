"use client";

import { useCallback, useRef, useState } from "react";
import { getJob } from "@/lib/api";
import type { JobResponse } from "@/lib/types";

export function usePollJob() {
  const [job, setJob] = useState<JobResponse | null>(null);
  const [polling, setPolling] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    setPolling(false);
  }, []);

  const start = useCallback(
    (jobId: string) => {
      stop();
      setPolling(true);
      const poll = async () => {
        try {
          const j = await getJob(jobId);
          setJob(j);
          if (j.status === "completed" || j.status === "failed") {
            stop();
          }
        } catch {
          stop();
        }
      };
      poll();
      timer.current = setInterval(poll, 2000);
    },
    [stop],
  );

  return { job, polling, start, stop };
}
