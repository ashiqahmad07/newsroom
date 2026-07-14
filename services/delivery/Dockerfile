# syntax=docker/dockerfile:1
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY services/delivery/go.mod services/delivery/go.sum ./services/delivery/
COPY packages/contracts/gen/go ./packages/contracts/gen/go
WORKDIR /src/services/delivery
RUN go mod download
COPY services/delivery/ ./
RUN CGO_ENABLED=0 go build -o /out/delivery ./cmd/delivery

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/delivery /delivery
USER nonroot:nonroot
EXPOSE 8081
ENTRYPOINT ["/delivery"]
