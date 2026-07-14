.PHONY: help install generate build lint test migrate compose-up compose-down go-build

help:
	@echo "Newsroom targets:"
	@echo "  make install      - pnpm install + go work sync"
	@echo "  make generate     - buf generate (TS + Go contracts)"
	@echo "  make build        - turbo build (TS) + go build"
	@echo "  make migrate      - apply drizzle/*.sql to DATABASE_URL"
	@echo "  make compose-up   - start local infra"
	@echo "  make compose-down - stop local infra"

install:
	pnpm install
	go work sync

generate:
	pnpm generate

build: generate
	pnpm turbo run build
	cd services/delivery && go build -o ../../bin/delivery ./cmd/delivery
	cd services/workers && go build -o ../../bin/workers ./cmd/workers

lint:
	pnpm --filter @newsroom/contracts lint
	pnpm --filter @newsroom/editorial-core lint:arch

migrate:
	pnpm db:migrate

compose-up:
	docker compose -f infra/docker-compose.yml up -d

compose-down:
	docker compose -f infra/docker-compose.yml down

go-build:
	cd services/delivery && go build -o ../../bin/delivery ./cmd/delivery
	cd services/workers && go build -o ../../bin/workers ./cmd/workers
