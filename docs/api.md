# API reference

## `GET /api/assessment/skill`
Returns the editable `skills/squat_analysis_skill.md` as `text/markdown` with `Cache-Control: no-store`. The browser loads it for each analysis; its marked JSON rule block controls the conservative depth-evidence rule. The AI agent also reads each requested criterion from this same file at runtime.

## `POST /api/assessment`
Summarizes an already-created client-side report. The route does not accept video bytes and does not persist data. The model receives only rep geometry and compact criterion/result/source fields.

### Request

```json
{
  "reps": [
    { "index": 1, "bottom": 1.8, "depth": null, "kneeAngle": 94, "hipAngle": 66, "backAngle": 72, "hipDrive": null, "confidence": 0.81 }
  ],
  "findings": [
    { "rep": 1, "criterion": "Squat depth", "result": "CANNOT_ASSESS", "source": "Reference p. 1, “The Squat,” Figure 2-1; pp. 12–13, “Squat Depth – Safety and Importance.”", "timestamp": 1.8 }
  ]
}
```

The request is schema-validated and limited to 64 KiB, 20 reps and 180 findings; source citations must exactly match the current skill. A best-effort per-process IP limit allows 5 requests per 10-minute window (serverless deployments may use multiple instances, so use a distributed limiter before public production). Each rep requires `index`, `bottom`, nullable `depth`, `kneeAngle`, `hipAngle`, `backAngle`, `hipDrive`, and `confidence`. Each finding requires `rep`, `criterion`, `result`, `source`, and nullable `timestamp`. The response is `{ "summary": "...", "agent": "..." }`. If AI Gateway is unavailable or does not produce a valid output schema, deterministic result counts are returned instead; the model cannot change the rep-level results.
