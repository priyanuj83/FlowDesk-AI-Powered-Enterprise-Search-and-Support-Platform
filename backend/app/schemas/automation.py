from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AutomationRuleCreate(BaseModel):
    tenant_id: str = "demo"
    name: str = Field(..., min_length=1, max_length=256)
    description: str | None = None
    enabled: bool = True
    trigger_type: str = "operational_finding.opened"
    conditions: dict[str, Any] = Field(default_factory=dict)
    actions: list[dict[str, Any]] = Field(default_factory=list)


class AutomationRuleUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    enabled: bool | None = None
    conditions: dict[str, Any] | None = None
    actions: list[dict[str, Any]] | None = None


class AutomationRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tenant_id: str
    name: str
    description: str | None
    enabled: bool
    trigger_type: str
    conditions: dict[str, Any]
    actions: list[dict[str, Any]]
    created_at: datetime
    updated_at: datetime | None = None


class AutomationRuleListResponse(BaseModel):
    rules: list[AutomationRuleResponse]
    total: int


class AutomationRunStepResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    run_id: UUID
    step_key: str
    action_type: str
    status: str
    input: dict[str, Any] | None = None
    output: dict[str, Any] | None = None
    error: str | None = None
    order_index: int
    created_at: datetime
    updated_at: datetime | None = None
    completed_at: datetime | None = None


class AutomationApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    run_id: UUID
    step_id: UUID
    status: str
    reason: str | None = None
    decided_by: str | None = None
    decided_at: datetime | None = None
    created_at: datetime
    updated_at: datetime | None = None


class AutomationRunListItem(BaseModel):
    id: UUID
    rule_id: UUID | None
    rule_name: str | None = None
    tenant_id: str
    trigger_type: str
    trigger_ref_type: str
    trigger_ref_id: UUID
    status: str
    summary: str | None = None
    error: str | None = None
    created_at: datetime
    updated_at: datetime | None = None
    completed_at: datetime | None = None


class AutomationRunListResponse(BaseModel):
    runs: list[AutomationRunListItem]
    total: int


class AutomationRunDetailResponse(AutomationRunListItem):
    steps: list[AutomationRunStepResponse]
    approvals: list[AutomationApprovalResponse]


class ApprovalDecisionRequest(BaseModel):
    decided_by: str = "demo-agent"


class AutomationTestRequest(BaseModel):
    rule_id: UUID | None = None
    finding_id: UUID
    tenant_id: str = "demo"


class AutomationTestResponse(BaseModel):
    matched: bool
    reason: str | None = None
    planned_actions: list[dict[str, Any]]
