# syntax=docker/dockerfile:1
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY services/workers/go.mod services/workers/go.sum ./services/workers/
COPY packages/contracts/gen/go ./packages/contracts/gen/go
WORKDIR /src/services/workers
RUN go mod download
COPY services/workers/ ./
RUN CGO_ENABLED=0 go build -o /out/workers ./cmd/workers

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/workers /workers
USER nonroot:nonroot
EXPOSE 8082
ENTRYPOINT ["/workers"]
