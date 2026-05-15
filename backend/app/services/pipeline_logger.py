import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.config import settings

logger = logging.getLogger(__name__)


class PipelineLogger:
    """Structured logger that writes per-step JSON files and a human-readable summary
    into pipeline_runs/{run_id}/ for every ticket processing run."""

    def __init__(self, run_id: str | None = None, total_steps: int = 1):
        self.run_id = run_id or str(uuid.uuid4())
        self.total_steps = total_steps
        self.run_dir = Path(settings.pipeline_runs_dir) / self.run_id
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.started_at = datetime.now(timezone.utc)
        self._steps: list[dict] = []
        logger.info(f"Pipeline run {self.run_id} initialized -> {self.run_dir}")

    def log_step(
        self,
        step_name: str,
        step_number: int,
        input_data: dict,
        output_data: dict,
        model: str,
        tokens_used: dict[str, int],
        duration_ms: float,
        status: str = "success",
        error: str | None = None,
    ) -> None:
        now = datetime.now(timezone.utc)
        record = {
            "run_id": self.run_id,
            "step": step_name,
            "step_number": step_number,
            "started_at": (now.isoformat()),
            "completed_at": now.isoformat(),
            "duration_ms": round(duration_ms, 1),
            "input": input_data,
            "output": output_data,
            "model": model,
            "tokens_used": tokens_used,
            "status": status,
            "error": error,
        }

        self._steps.append(record)

        filename = f"{step_number:02d}_{step_name}.json"
        filepath = self.run_dir / filename
        with open(filepath, "w") as f:
            json.dump(record, f, indent=2, default=str)

        log_fn = logger.info if status == "success" else logger.error
        log_fn(
            f"[run={self.run_id}] Step {step_number}/{self.total_steps} "
            f"{step_name} -- {status} -- {duration_ms:.0f}ms"
        )

    def write_summary(self, overall_status: str = "COMPLETED") -> str:
        total_duration = sum(s["duration_ms"] for s in self._steps)
        lines = [
            "=" * 50,
            f"Pipeline Run: {self.run_id}",
            f"Started: {self.started_at.isoformat()}",
            "=" * 50,
            "",
        ]

        for step in self._steps:
            status_label = step["status"].upper()
            header = (
                f"[STEP {step['step_number']}/{self.total_steps}] "
                f"{step['step'].replace('_', ' ').title()} "
                f"-- {step['duration_ms']:.0f}ms -- {status_label}"
            )
            lines.append(header)

            output = step.get("output") or {}
            summary_parts = _extract_summary_fields(step["step"], output)
            for part in summary_parts:
                lines.append(f"  {part}")

            if step.get("error"):
                lines.append(f"  Error: {step['error']}")

            lines.append("")

        lines.append("=" * 50)
        lines.append(f"Total Duration: {total_duration:.0f}ms | Status: {overall_status}")
        lines.append("=" * 50)

        summary_text = "\n".join(lines)
        filepath = self.run_dir / "run_summary.txt"
        with open(filepath, "w") as f:
            f.write(summary_text)

        logger.info(f"[run={self.run_id}] Summary written -> {filepath}")
        return summary_text


    def log_graph_start(self, graph_name: str) -> None:
        """Record that a LangGraph workflow has started."""
        self._graph_name = graph_name
        self.started_at = datetime.now(timezone.utc)
        logger.info(
            f"[run={self.run_id}] Graph '{graph_name}' started -> {self.run_dir}"
        )

    def log_graph_end(self, status: str = "COMPLETED") -> str:
        """Finalise the graph run and write the summary file."""
        return self.write_summary(overall_status=status)


def _extract_summary_fields(step_name: str, output: dict) -> list[str]:
    """Pull the most useful fields from a step's output for the human-readable summary."""
    parts: list[str] = []
    if step_name == "classification":
        parts.append(f"Category: {output.get('category', 'N/A')}")
        parts.append(f"Confidence: {output.get('confidence', 'N/A')}")
    elif step_name == "summarization":
        summary = output.get("summary", "N/A")
        parts.append(f"Summary: {summary[:120]}{'...' if len(str(summary)) > 120 else ''}")
    elif step_name == "extraction":
        parts.append(
            f"Urgency: {output.get('urgency', 'N/A')} | "
            f"Issue: {output.get('issue_type', 'N/A')}"
        )
    elif step_name == "routing":
        parts.append(
            f"Team: {output.get('team', 'N/A')} | "
            f"Priority: {output.get('priority', 'N/A')}"
        )
    elif step_name == "response_generation":
        ans = output.get("answer", "")
        parts.append(
            f"Answer: {ans[:120]}{'...' if len(str(ans)) > 120 else ''}"
        )
        parts.append(f"Citations: {len(output.get('citations', []))}")
    else:
        for k, v in list(output.items())[:3]:
            parts.append(f"{k}: {v}")
    return parts
