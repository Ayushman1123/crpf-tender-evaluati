# Tender Evaluation Platform

Microservices-based backend and frontend for AI-assisted tender evaluation with Azure-ready container deployment.

## Backend services

- `api-gateway` (port `3000`): entrypoint, auth middleware, request routing.
- `tender-service` (port `3001`): tender and bidder document management.
- `ocr-service` (port `3002`): OCR processing.
- `evaluation-service` (port `3003`): multi-agent evaluation orchestration.
- `report-service` (port `3004`): evaluation report generation and PDF export.
- `audit-service` (port `3005`): immutable audit event logging.

## Multi-agent evaluation flow

The evaluation service now runs a dedicated set of agents to solve different decision tasks:

1. Criteria matcher (evidence extraction)
2. Verdict scorer (criterion-level decision)
3. Risk analyzer (coverage and OCR quality risk)
4. Compliance reviewer (mandatory gap detection)
5. Fraud signal detector (duplicate/suspicious text patterns)
6. Review router (forces human review when confidence/risk requires it)

## Local run

1. Copy `backend/.env.example` into your environment.
2. Start services with Docker:

```bash
docker compose up --build
```

3. Check health endpoints:

- `http://localhost:3000/api/health`
- `http://localhost:3001/health`
- `http://localhost:3002/health`
- `http://localhost:3003/health`
- `http://localhost:3004/health`
- `http://localhost:3005/health`

## Azure release pipeline

Release flow is defined in `azure-pipelines.yml` and uses staged ACR + AKS deployment:

1. Build and test services.
2. Build and push service images to ACR.
3. Generate release manifests from `infrastructure/kubernetes/release-template.yaml`.
4. Deploy `develop` to development AKS.
5. Deploy `v*` tags to production AKS.

See `RELEASE.md` for complete release instructions.
