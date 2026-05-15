from app.workflows.proactive_graph import proactive_workflow


def test_proactive_workflow_runs():
    st = proactive_workflow.invoke(
        {
            "run_id": "test",
            "request_type": "proactive",
            "stages": ["no_signals"],
        }
    )
    assert "stages" in st
    assert "audit" in (st.get("stages") or [])
