#!/usr/bin/env bash
set -euo pipefail

# Builds the static site image, pushes it to Docker Hub and redeploys the Railway service.
IMAGE="##DOCKER_HUB_USER##/##PROJECT_NAME##:latest"
RAILWAY_SERVICE="##PROJECT_NAME##"
RAILWAY_TOKEN_PASS_ENTRY="##PROJECT_NAME##/RAILWAY_TOKEN"

BYPASS_TESTS=false

for arg in "$@"; do
    case "$arg" in
        --bypass-tests)
            BYPASS_TESTS=true
            ;;
    esac
done

if [ "$BYPASS_TESTS" = false ]; then
    echo "Running lint and unit tests..."
    npm --prefix frontend run lint
    npm --prefix frontend test
    echo "Checks passed."
else
    echo "Skipping checks (--bypass-tests flag set)."
fi

docker build --platform linux/amd64 -t "$IMAGE" . &&
docker push "$IMAGE" &&
RAILWAY_TOKEN=$(pass show "$RAILWAY_TOKEN_PASS_ENTRY") railway redeploy -s "$RAILWAY_SERVICE" -y
