#!/bin/bash
set -euxo pipefail
# OpenSearch 2.19.1 — security disabled for private VPC only.
docker run -d --restart unless-stopped --name opensearch \
  -p 9200:9200 \
  -e discovery.type=single-node \
  -e plugins.security.disabled=true \
  -e OPENSEARCH_JAVA_OPTS='-Xms1g -Xmx1g' \
  -e DISABLE_INSTALL_DEMO_CONFIG=true \
  opensearchproject/opensearch:2.19.1
